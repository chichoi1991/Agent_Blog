#!/usr/bin/env node
// catblog-sync/publish.mjs — Copilot 가 연 CAT 블로그 번역 PR 을 검증하고, 사람 없이 병합한다(babysitter).
//   node tools/catblog-sync/publish.mjs [--dry-run] [--pr N] [--no-build]
//   node tools/catblog-sync/publish.mjs --pr N --legacy --dry-run     # 레거시 번들 PR 검증 리포트(병합 안 함)
// env: GH_TOKEN(PAT 권장, 없으면 GITHUB_TOKEN) · GITHUB_REPOSITORY · CATBLOG_PAT_IN_USE=true|false
//      CATBLOG_AUTOPUBLISH(off 면 중단) · CATBLOG_REVIEW_WINDOW_HOURS(0=즉시) · CATBLOG_MAX_FIX_ROUNDS(2)
//      CATBLOG_ISSUE_TIMEOUT_HOURS(3) · CATBLOG_WORKING_TIMEOUT_HOURS(6) · CATBLOG_SKIP_BUILD(1 이면 Jekyll 빌드 생략)
// 원칙: PR 내용은 '데이터'다. PR 브랜치의 코드는 실행하지 않고, master 의 검증기로만 판정한다.
import { readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { ROOT, SYNC_DIR, readJson, isPublished } from "./lib/util.mjs";
import { ghClient, summary } from "./lib/gh.mjs";
import { validatePost } from "./validate.mjs";
import { autofix } from "./autofix.mjs";
import { MARK_RE } from "./assign-copilot.mjs";

const { values: A } = parseArgs({ options: { "dry-run": { type: "boolean", default: false }, pr: { type: "string" }, legacy: { type: "boolean", default: false }, "no-build": { type: "boolean", default: false } } });
const DRY = A["dry-run"], ONLY = A.pr ? Number(A.pr) : null;
const num = (k, d) => (process.env[k] !== undefined && process.env[k] !== "" && Number.isFinite(Number(process.env[k])) ? Number(process.env[k]) : d);
const WINDOW_H = num("CATBLOG_REVIEW_WINDOW_HOURS", 0), MAX_FIX = num("CATBLOG_MAX_FIX_ROUNDS", 2), ISSUE_TIMEOUT_H = num("CATBLOG_ISSUE_TIMEOUT_HOURS", 3), WORKING_TIMEOUT_H = num("CATBLOG_WORKING_TIMEOUT_HOURS", 6);
const PAT = process.env.CATBLOG_PAT_IN_USE === "true";
const gh = ghClient({ token: process.env.GH_TOKEN || process.env.GITHUB_TOKEN, repo: process.env.GITHUB_REPOSITORY || "chichoi1991/Agent_Blog", dryRun: DRY });
const hours = (iso) => (Date.now() - new Date(iso).getTime()) / 3600e3;
const manifest = readJson(join(SYNC_DIR, "incoming", "_manifest.json"), { items: [] });
const events = []; // 알림용 한 줄 요약

const rawAt = (path, ref) => gh.raw(`${gh.base}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${ref}`);

async function copilotState(n) {
  const tl = await gh.paginate(`${gh.base}/issues/${n}/timeline`, 3);
  const ev = tl.filter((e) => /^copilot_work_(started|finished|finished_failure)$/.test(e.event));
  const last = ev[ev.length - 1];
  return last ? { kind: last.event, at: last.created_at } : { kind: "none", at: null };
}

function buildGate(slug, koText, enText) {
  if (A["no-build"] || process.env.CATBLOG_SKIP_BUILD) return null;
  const kp = join(ROOT, "_chapters", `catblog-${slug}.md`), ep = join(ROOT, "_chapters_en", `catblog-${slug}.md`);
  writeFileSync(kp, koText); writeFileSync(ep, enText);
  try {
    const r = spawnSync("bundle", ["exec", "jekyll", "build", "--quiet", "-d", join(tmpdir(), "catblog-site")], { cwd: ROOT, encoding: "utf8", timeout: 10 * 60 * 1000 });
    return r.status === 0 ? null : `jekyll build 실패: ${(r.stderr || r.stdout || "").slice(-400)}`;
  } finally { rmSync(kp, { force: true }); rmSync(ep, { force: true }); }
}

async function closePr(pr, why) {
  await gh.rest("POST", `${gh.base}/issues/${pr.number}/comments`, { body: `자동 게시 봇: ${why}` });
  await gh.rest("PATCH", `${gh.base}/pulls/${pr.number}`, { state: "closed" });
  try { await gh.rest("DELETE", `${gh.base}/git/refs/heads/${pr.head.ref}`); } catch { /* 이미 없음 */ }
}

// 검증 실패: 수정 라운드 안이면 Copilot 에게 고치라고 요청, 한도를 넘으면 PR·이슈를 닫고 catblog-failed 처리(다음 감지 때 새 시도).
async function onValidationFailure(pr, issue, slug, reasons, cs) {
  const body = `<!-- catblog-validation -->\n자동 게시 검증 실패 — ${slug}\n${reasons.slice(0, 15).map((r) => `- ${r}`).join("\n")}`;
  cs ??= await gh.paginate(`${gh.base}/issues/${pr.number}/comments`, 3);
  const rounds = cs.filter((c) => (c.body || "").includes("<!-- catblog-fix-round -->")).length;
  if (PAT && rounds < MAX_FIX) {
    await gh.rest("POST", `${gh.base}/issues/${pr.number}/comments`, { body: `@copilot 자동 검증에서 아래 문제가 발견됐어. 같은 브랜치에서 고쳐줘(허용된 2개 파일만 수정).\n\n<!-- catblog-fix-round -->\n${reasons.slice(0, 15).map((r) => `- ${r}`).join("\n")}` });
    events.push(`🔁 ${slug}: 검증 실패 → Copilot 수정 요청(${rounds + 1}/${MAX_FIX}) — ${reasons[0]}`);
    return { outcome: "fix-requested", detail: reasons[0] };
  }
  await gh.rest("POST", `${gh.base}/issues/${issue.number}/comments`, { body });
  await gh.rest("PATCH", `${gh.base}/issues/${issue.number}`, { labels: [...new Set([...issue.labels.map((l) => l.name), "catblog-failed"])], state: "closed", state_reason: "not_planned" });
  await closePr(pr, "검증 실패로 닫음(다음 감지 주기에 새로 시도합니다).");
  events.push(`❌ ${slug}: 검증 실패로 PR #${pr.number} 닫음 — ${reasons[0]}`);
  return { outcome: "failed", detail: reasons[0] };
}

async function handlePr(pr, slug, issue) {
  const labels = pr.labels.map((l) => l.name);
  if (labels.includes("hold")) return { outcome: "skip", detail: "hold 라벨" };
  if (pr.head.repo?.full_name !== gh.repo) return { outcome: "skip", detail: "포크 PR 은 다루지 않음" };
  if (isPublished(slug)) { await closePr(pr, "이미 게시된 slug 라 중복(superseded)으로 닫음."); return { outcome: "closed", detail: "superseded" }; }
  const st = await copilotState(pr.number);
  if (st.kind === "copilot_work_started") {
    if (hours(pr.created_at) > WORKING_TIMEOUT_H) return onValidationFailure(pr, issue, slug, [`Copilot 작업이 ${WORKING_TIMEOUT_H}시간 넘게 끝나지 않음`]);
    return { outcome: "skip", detail: "Copilot 작업 중" };
  }
  if (st.kind === "none") return { outcome: "skip", detail: "Copilot 이벤트 없음" };
  if (st.kind === "copilot_work_finished_failure") return onValidationFailure(pr, issue, slug, ["Copilot 세션이 실패로 종료됨"]);
  if (hours(pr.updated_at) < 0.05) return { outcome: "skip", detail: "방금 갱신됨(3분 디바운스)" };
  const cs = await gh.paginate(`${gh.base}/issues/${pr.number}/comments`, 3);
  const lastFix = cs.filter((c) => (c.body || "").includes("<!-- catblog-fix-round -->")).pop();
  if (lastFix && new Date(lastFix.created_at) > new Date(st.at)) { // 수정 요청 뒤 Copilot 이 아직 새로 끝내지 않음
    if (hours(lastFix.created_at) > WORKING_TIMEOUT_H) return onValidationFailure(pr, issue, slug, ["수정 요청 후 Copilot 이 응답하지 않음"], cs);
    return { outcome: "skip", detail: "수정 요청 후 Copilot 응답 대기" };
  }

  // 1) 변경 파일 허용목록: 정확히 ko/en 2개(+이 slug 의 이미지 추가만)
  const koPath = `_chapters/catblog-${slug}.md`, enPath = `_chapters_en/catblog-${slug}.md`;
  const files = await gh.paginate(`${gh.base}/pulls/${pr.number}/files`, 5);
  const bad = files.filter((f) => !(f.status === "added" && (f.filename === koPath || f.filename === enPath || (f.filename.startsWith(`assets/catblog/${slug}/`) && /\.(png|jpe?g|gif|webp|avif)$/i.test(f.filename)))));
  if (bad.length) return onValidationFailure(pr, issue, slug, [`허용되지 않은 변경 파일: ${bad.slice(0, 5).map((f) => `${f.filename}(${f.status})`).join(", ")} — ${koPath}, ${enPath} 두 파일만 추가해야 함`], cs);
  const koFile = files.find((f) => f.filename === koPath), enFile = files.find((f) => f.filename === enPath);
  if (!koFile || !enFile) return onValidationFailure(pr, issue, slug, [`${!koFile ? koPath : ""} ${!enFile ? enPath : ""} 가 없음`.trim()], cs);

  // 2) 내용 검증(원문은 master 에 스테이징된 incoming/<slug>.md)
  const item = manifest.items.find((i) => i.slug === slug);
  const origKo = await rawAt(koPath, pr.head.sha), origEn = await rawAt(enPath, pr.head.sha);
  const fx = autofix({ koText: origKo, enText: origEn, publishedYmd: item?.source_published });
  const srcPath = join(SYNC_DIR, "incoming", `${slug}.md`);
  const v = validatePost({ slug, koText: fx.koText, enText: fx.enText, srcText: existsSync(srcPath) ? readFileSync(srcPath, "utf8") : null, item });
  if (!v.ok) return onValidationFailure(pr, issue, slug, v.errors, cs);
  const buildErr = buildGate(slug, fx.koText, fx.enText);
  if (buildErr) return onValidationFailure(pr, issue, slug, [buildErr], cs);

  // 3) (선택) 검토 창
  if (WINDOW_H > 0 && hours(st.at) < WINDOW_H) return { outcome: "skip", detail: `검토 창 ${WINDOW_H}h 대기(남은 ${(WINDOW_H - hours(st.at)).toFixed(1)}h)` };
  if (DRY) return { outcome: "would-merge", detail: `autofix=[${fx.changes.join(", ")}] warnings=${v.warnings.length}` };

  // 4) 보정이 있으면 PR 브랜치에 커밋 → ready → squash 병합(검증한 head sha 로 고정)
  let head = pr.head.sha;
  if (fx.changes.length) {
    for (const [path, text, f] of [[koPath, fx.koText, koFile], [enPath, fx.enText, enFile]]) {
      const r = await gh.rest("PUT", `${gh.base}/contents/${path}`, { message: `chore(catblog): normalize ${slug} (${fx.changes.join(", ")})`, content: Buffer.from(text, "utf8").toString("base64"), sha: f.sha, branch: pr.head.ref });
      head = r.commit.sha;
    }
  }
  if (pr.draft) await gh.graphql(`mutation ($id: ID!) { markPullRequestReadyForReview(input: { pullRequestId: $id }) { pullRequest { isDraft } } }`, { id: pr.node_id });
  await gh.rest("PUT", `${gh.base}/pulls/${pr.number}/merge`, { merge_method: "squash", sha: head, commit_title: `feat(catblog): publish ${slug} (ko+en)`, commit_message: `Source: ${item?.source_url ?? ""}\n\nFixes #${issue.number}` });
  try { await gh.rest("DELETE", `${gh.base}/git/refs/heads/${pr.head.ref}`); } catch { /* 무시 */ }
  events.push(`✅ ${slug}: PR #${pr.number} 병합·게시${fx.changes.length ? ` (자동 보정: ${fx.changes.join(", ")})` : ""}`);
  return { outcome: "merged", detail: v.warnings.length ? `경고 ${v.warnings.length}건` : "" };
}

async function legacyReport(n) {
  const pr = await gh.rest("GET", `${gh.base}/pulls/${n}`);
  const files = await gh.paginate(`${gh.base}/pulls/${n}/files`, 10);
  const slugs = files.map((f) => f.filename.match(/^_chapters\/catblog\d*-(.+)\.md$/)).filter(Boolean).map((m) => [m[1], m[0]]);
  let ok = 0;
  for (const [slug, kp] of slugs) {
    const ep = kp.replace("_chapters/", "_chapters_en/");
    const item = manifest.items.find((i) => i.slug === slug);
    const fx = autofix({ koText: await rawAt(kp, pr.head.sha), enText: await rawAt(ep, pr.head.sha), publishedYmd: item?.source_published, legacy: true });
    const srcPath = join(SYNC_DIR, "incoming", `${slug}.md`);
    const v = validatePost({ slug, koText: fx.koText, enText: fx.enText, srcText: existsSync(srcPath) ? readFileSync(srcPath, "utf8") : null, item, legacy: true });
    if (v.ok) ok++;
    console.log(`${v.ok ? "PASS" : "FAIL"} ${slug} autofix=[${fx.changes.join(", ")}]${v.errors.map((e) => `\n   ERROR ${e}`).join("")}`);
  }
  console.log(`legacy PR #${n}: ${ok}/${slugs.length} 통과 (병합은 하지 않음)`);
}

async function notify(lines) {
  if (!lines.length) return;
  const open = await gh.rest("GET", `${gh.base}/issues?labels=catblog-status&state=open&per_page=1`);
  let n = open?.[0]?.number;
  if (!n) n = (await gh.rest("POST", `${gh.base}/issues`, { title: "CAT 블로그 자동 게시 현황 (bot)", body: "자동 게시 봇의 결과를 댓글로 남깁니다. 일시 중지: `gh variable set CATBLOG_AUTOPUBLISH --body off`", labels: ["catblog-status"], assignees: [gh.owner] }))?.number;
  if (n) await gh.rest("POST", `${gh.base}/issues/${n}/comments`, { body: lines.join("\n") });
}

async function main() {
  if (process.env.CATBLOG_AUTOPUBLISH === "off") { console.log("CATBLOG_AUTOPUBLISH=off — 자동 게시 일시 중지."); return; }
  if (A.legacy) { if (!ONLY) throw new Error("--legacy 는 --pr N 과 함께 사용"); return legacyReport(ONLY); }
  const prs = await gh.paginate(`${gh.base}/pulls?state=open`, 3);
  const results = [], mapped = new Set();
  for (const pr of prs) {
    if (ONLY && pr.number !== ONLY) continue;
    const iid = (pr.body || "").match(/(?:fixes|closes|resolves)\s+#(\d+)/i)?.[1];
    if (!iid) continue;
    try {
      const issue = await gh.rest("GET", `${gh.base}/issues/${iid}`);
      const slug = (issue.body || "").match(MARK_RE)?.[1];
      if (!slug || !issue.labels.some((l) => l.name === "catblog-sync")) continue; // 마커 없는 레거시/타 파이프라인 PR 은 건드리지 않음
      mapped.add(slug);
      const r = await handlePr(pr, slug, issue);
      results.push({ slug, pr: pr.number, ...r });
    } catch (e) { results.push({ slug: `#${pr.number}`, pr: pr.number, outcome: "error", detail: e.message }); events.push(`⚠️ PR #${pr.number} 처리 중 오류: ${e.message.slice(0, 160)}`); }
  }
  // PR 없이 오래된 열린 이슈(에이전트가 PR 을 못 열었음) → 닫고 다음 감지에서 재시도
  if (!ONLY) {
    for (const i of await gh.paginate(`${gh.base}/issues?labels=catblog-sync&state=open`, 3)) {
      const slug = (i.body || "").match(MARK_RE)?.[1];
      if (i.pull_request || !slug || mapped.has(slug) || hours(i.created_at) < ISSUE_TIMEOUT_H) continue;
      await gh.rest("POST", `${gh.base}/issues/${i.number}/comments`, { body: `<!-- catblog-validation -->\nPR 이 ${ISSUE_TIMEOUT_H}시간 안에 열리지 않아 닫습니다(다음 감지 주기에 재시도).\n- Copilot 세션이 PR 을 만들지 못함` });
      await gh.rest("PATCH", `${gh.base}/issues/${i.number}`, { state: "closed", state_reason: "not_planned" });
      events.push(`⏱️ ${slug}: 이슈 #${i.number} 에 PR 이 없어 닫음(재시도 예정)`);
    }
  }
  const md = `### catblog publish${DRY ? " (dry-run)" : ""}\n` + (results.length ? results.map((r) => `- #${r.pr} ${r.slug}: **${r.outcome}** ${r.detail || ""}`).join("\n") : "- 처리할 PR 없음");
  console.log(md); summary(md);
  if (!DRY) {
    if (results.some((r) => r.outcome === "merged") && !PAT) {
      await gh.rest("POST", `${gh.base}/actions/workflows/jekyll-gh-pages.yml/dispatches`, { ref: "master" }); // GITHUB_TOKEN 병합은 push 워크플로를 깨우지 않는다
    }
    await notify(events);
  }
}

main().catch((e) => { console.error(`::error::${e.message}`); process.exit(1); });
