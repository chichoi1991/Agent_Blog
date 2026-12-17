#!/usr/bin/env node
// catblog-sync/publish.mjs — Copilot 가 연 CAT 블로그 번역 PR 을 검증하고, 사람 없이 병합한다(babysitter).
//   node tools/catblog-sync/publish.mjs [--dry-run] [--pr N] [--no-build]
//   node tools/catblog-sync/publish.mjs --pr N --legacy --dry-run     # 임의 PR 의 챕터 검증 리포트(GET 만, 병합 안 함)
//   node tools/catblog-sync/publish.mjs --build-selftest              # 글 없이 Jekyll 빌드 + 이미지 검사만 실행해 빌드 게이트 환경을 점검(쓰기·API 호출 없음)
// env: GH_TOKEN(PAT 권장, 없으면 GITHUB_TOKEN) · GITHUB_REPOSITORY · CATBLOG_PAT_IN_USE=true|false
//      CATBLOG_AUTOPUBLISH(on=병합 · off=완전 중지 · 그 외(미설정)=드라이런: 판정만 하고 쓰기 호출은 코드로 차단)
//      CATBLOG_REVIEW_WINDOW_HOURS(0=즉시) · CATBLOG_MAX_FIX_ROUNDS(2) · CATBLOG_ISSUE_TIMEOUT_HOURS(3)
//      CATBLOG_WORKING_TIMEOUT_HOURS(6) · CATBLOG_SKIP_BUILD(1 이면 Jekyll 빌드·이미지 검사 생략)
//      CATBLOG_JEKYLL_CMD(Jekyll 실행 명령 JSON 배열, 기본 ["bundle","exec","jekyll"] — 환경이 다르거나 테스트에서 대체할 때)
// 원칙: PR 내용은 '데이터'다. PR 브랜치의 코드는 실행하지 않고, master 의 검증기로만 판정한다.
import { readFileSync, writeFileSync, existsSync, rmSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { ROOT, SYNC_DIR, readJson, isPublished, pipelineMode, parseFrontMatter } from "./lib/util.mjs";
import { ghClient, summary, notifyStatus } from "./lib/gh.mjs";
import { validatePost } from "./validate.mjs";
import { autofix } from "./autofix.mjs";
import { MARK_RE } from "./assign-copilot.mjs";

const { values: A } = parseArgs({ options: { "dry-run": { type: "boolean", default: false }, pr: { type: "string" }, legacy: { type: "boolean", default: false }, "no-build": { type: "boolean", default: false }, "build-selftest": { type: "boolean", default: false } } });
const MODE = pipelineMode(process.env.CATBLOG_AUTOPUBLISH, { dry: A["dry-run"] || A.legacy });
const LIVE = MODE === "live", DRY = !LIVE, ONLY = A.pr ? Number(A.pr) : null;
const num = (k, d) => (process.env[k] !== undefined && process.env[k] !== "" && Number.isFinite(Number(process.env[k])) ? Number(process.env[k]) : d);
const WINDOW_H = num("CATBLOG_REVIEW_WINDOW_HOURS", 0), MAX_FIX = num("CATBLOG_MAX_FIX_ROUNDS", 2), ISSUE_TIMEOUT_H = num("CATBLOG_ISSUE_TIMEOUT_HOURS", 3), WORKING_TIMEOUT_H = num("CATBLOG_WORKING_TIMEOUT_HOURS", 6);
const PAT = process.env.CATBLOG_PAT_IN_USE === "true";
const SKIP_BUILD = A["no-build"] || ["1", "true"].includes(String(process.env.CATBLOG_SKIP_BUILD || "").toLowerCase());
const gh = ghClient({ token: process.env.GH_TOKEN || process.env.GITHUB_TOKEN, repo: process.env.GITHUB_REPOSITORY || "chichoi1991/Agent_Blog", dryRun: DRY });
const hours = (iso) => (Date.now() - new Date(iso).getTime()) / 3600e3;
const manifest = readJson(join(SYNC_DIR, "incoming", "_manifest.json"), { items: [] });
const events = []; // 알림용 한 줄 요약
const mergedNow = new Set(); // 이번 실행에서 병합한 slug(같은 글의 중복 PR 을 닫기 위함)
const tail = (s, n = 400) => String(s || "").trim().slice(-n);
const noMention = (s) => String(s).replace(/@/g, "@\u200b"); // 댓글에 실린 검증 사유가 제3자를 멘션하지 않게 한다

const rawAt = (path, ref) => gh.raw(`${gh.base}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${ref}`);

// 타임라인의 마지막 copilot_work_* 이벤트로 Copilot 세션 상태를 판정한다.
async function copilotState(n) {
  const tl = await gh.paginate(`${gh.base}/issues/${n}/timeline`, 3);
  const last = tl.filter((e) => /^copilot_work_/.test(e.event)).pop();
  if (!last) return { kind: "none", at: null };
  const kind = last.event === "copilot_work_started" ? "working" : last.event === "copilot_work_finished" ? "finished" : /fail/.test(last.event) ? "failed" : "unknown";
  return { kind, at: last.created_at, event: last.event };
}

// ---- 빌드 게이트: Jekyll 빌드 + Pages 배포 워크플로(jekyll-gh-pages.yml)와 같은 이미지 검사 ----
const JEKYLL_CMD = (() => {
  try { const v = JSON.parse(process.env.CATBLOG_JEKYLL_CMD || ""); if (Array.isArray(v) && v.length && v.every((x) => typeof x === "string")) return v; } catch { /* 기본값 사용 */ }
  return ["bundle", "exec", "jekyll"];
})();
function jekyll(site, env) {
  const r = spawnSync(JEKYLL_CMD[0], [...JEKYLL_CMD.slice(1), "build", "--quiet", "-d", site], { cwd: ROOT, encoding: "utf8", timeout: 10 * 60 * 1000, env });
  return r.error ? { ok: false, env: true, out: String(r.error.message) } : { ok: r.status === 0, env: false, out: `${r.stderr || ""}${r.stdout || ""}` };
}
function checkImages(site, tmp, extraArgs, label) {
  const report = join(tmp, `${label}.json`);
  const r = spawnSync(process.execPath, [join(ROOT, "tools", "check-images.mjs"), "--site", site, "--allow-stale", "--report", report, ...extraArgs], { cwd: ROOT, encoding: "utf8", timeout: 10 * 60 * 1000 });
  if (r.status === 0) return [];
  let errors = [];
  try { errors = JSON.parse(readFileSync(report, "utf8")).errors || []; } catch { return [`이미지 검사 실행 실패: ${tail(r.stderr || r.stdout, 200)}`]; }
  // 원격 URL 의 일시적 네트워크 오류('Request failed')는 글의 결함이 아니므로 막지 않는다.
  return errors.filter((e) => !/^Request failed/.test(e.problem || "")).slice(0, 5).map((e) => `이미지 검사 실패: ${e.problem} — ${String(e.url || e.src || "").slice(0, 160)}${e.pages ? ` (${e.pages.slice(0, 2).join(", ")})` : ""}`);
}
// 빌드 하위 프로세스에는 토큰류 환경 변수를 넘기지 않는다.
function jekyllEnv() {
  const env = { ...process.env, JEKYLL_ENV: "production" };
  for (const k of Object.keys(env)) if (/TOKEN|SECRET|PASSWORD|CREDENTIAL/i.test(k)) delete env[k];
  return env;
}
// 글 없이 현재 master 만으로 빌드 게이트(Jekyll + check-images 로컬 검사)가 도는지 점검한다. 실패하면 exit 1.
function buildSelftest() {
  const tmp = mkdtempSync(join(tmpdir(), "catblog-selftest-"));
  try {
    const site = join(tmp, "site"), b = jekyll(site, jekyllEnv());
    if (!b.ok) { console.log(`FAIL jekyll build${b.env ? "(실행 오류)" : ""}: ${tail(b.out)}`); process.exitCode = 1; return; }
    const errs = checkImages(site, tmp, [], "img-local");
    console.log(errs.length ? `FAIL check-images: ${errs.join(" · ")}` : "PASS jekyll build + check-images(local)");
    if (errs.length) process.exitCode = 1;
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
// 반환: null(통과) | { message } (글 결함) | { env: true, message } (글과 무관한 빌드 환경 오류)
function buildGate(slug, koText, enText) {
  if (SKIP_BUILD) return null;
  const kp = join(ROOT, "_chapters", `catblog-${slug}.md`), ep = join(ROOT, "_chapters_en", `catblog-${slug}.md`);
  const tmp = mkdtempSync(join(tmpdir(), "catblog-site-"));
  const env = jekyllEnv();
  try {
    writeFileSync(kp, koText); writeFileSync(ep, enText);
    const site = join(tmp, "site");
    const b = jekyll(site, env);
    if (!b.ok) {
      if (b.env) return { env: true, message: `Jekyll 실행 오류: ${tail(b.out, 200)}` };
      rmSync(kp, { force: true }); rmSync(ep, { force: true });
      if (!jekyll(join(tmp, "base"), env).ok) return { env: true, message: `Jekyll 빌드 환경 오류(글과 무관, 글 없이도 실패): ${tail(b.out, 300)}` };
      return { message: `jekyll build 실패: ${tail(b.out)}` };
    }
    const errs = [
      ...checkImages(site, tmp, [], "img-local"),
      ...checkImages(site, tmp, ["--remote", "--page", `chapters/catblog-${slug}/index.html`, "--page", `en/chapters/catblog-${slug}/index.html`], "img-remote"),
    ];
    return errs.length ? { message: errs.join(" · ") } : null;
  } finally { rmSync(kp, { force: true }); rmSync(ep, { force: true }); rmSync(tmp, { recursive: true, force: true }); }
}

async function closePr(pr, why) {
  await gh.rest("POST", `${gh.base}/issues/${pr.number}/comments`, { body: `자동 게시 봇: ${why}` });
  await gh.rest("PATCH", `${gh.base}/pulls/${pr.number}`, { state: "closed" });
  try { await gh.rest("DELETE", `${gh.base}/git/refs/heads/${pr.head.ref}`); } catch { /* 이미 없음 */ }
}

// 검증 실패: 수정 라운드 안이면 Copilot 에게 고치라고 요청, 한도를 넘으면 PR·이슈를 닫고 catblog-failed 처리(다음 감지 때 새 시도).
// noFix=true 는 글 내용이 아니라 세션 문제(타임아웃·세션 실패·무응답)라 수정 요청으로 고칠 수 없는 경우 — 바로 닫고 새 시도로 넘긴다.
async function onValidationFailure(pr, issue, slug, reasons, cs, { noFix = false } = {}) {
  if (DRY) return { outcome: "would-reject", detail: reasons.slice(0, 6).join(" ; ") };
  const list = reasons.slice(0, 15).map((r) => `- ${noMention(r)}`).join("\n");
  cs ??= await gh.paginate(`${gh.base}/issues/${pr.number}/comments`, 3);
  const rounds = cs.filter((c) => (c.body || "").includes("<!-- catblog-fix-round -->")).length;
  if (PAT && !noFix && rounds < MAX_FIX) {
    await gh.rest("POST", `${gh.base}/issues/${pr.number}/comments`, { body: `@copilot 자동 검증에서 아래 문제가 발견됐어. 같은 브랜치에서 고쳐줘(허용된 2개 파일만 수정).\n\n<!-- catblog-fix-round -->\n${list}` });
    events.push(`🔁 ${slug}: 검증 실패 → Copilot 수정 요청(${rounds + 1}/${MAX_FIX}) — ${noMention(reasons[0])}`);
    return { outcome: "fix-requested", detail: reasons[0] };
  }
  await gh.rest("POST", `${gh.base}/issues/${issue.number}/comments`, { body: `<!-- catblog-validation -->\n자동 게시 검증 실패 — ${slug}\n${list}` });
  await gh.rest("PATCH", `${gh.base}/issues/${issue.number}`, { state: "closed", state_reason: "not_planned" });
  try { await gh.rest("POST", `${gh.base}/issues/${issue.number}/labels`, { labels: ["catblog-failed"] }); } catch (e) { console.warn(`::warning::catblog-failed 라벨을 붙이지 못함: ${e.message.slice(0, 120)}`); }
  await closePr(pr, "검증 실패로 닫음(다음 감지 주기에 새로 시도합니다).");
  events.push(`❌ ${slug}: 검증 실패로 PR #${pr.number} 닫음 — ${noMention(reasons[0])}`);
  return { outcome: "failed", detail: reasons[0] };
}

async function handlePr(pr, slug, issue, defaultBranch) {
  const labels = [...pr.labels, ...issue.labels].map((l) => l.name);
  if (labels.includes("hold")) return { outcome: "skip", detail: "hold 라벨" };
  if (pr.head.repo?.full_name !== gh.repo) return { outcome: "skip", detail: "포크 PR 은 다루지 않음" };
  if (pr.base.ref !== defaultBranch) return { outcome: "skip", detail: `base(${pr.base.ref}) 가 기본 브랜치(${defaultBranch}) 가 아님` };
  if (isPublished(slug) || mergedNow.has(slug)) {
    if (DRY) return { outcome: "would-close", detail: "이미 게시된 slug(superseded)" };
    await closePr(pr, "이미 게시된 slug 라 중복(superseded)으로 닫음.");
    return { outcome: "closed", detail: "superseded" };
  }
  const st = await copilotState(pr.number);
  if (st.kind === "working") {
    if (hours(st.at) > WORKING_TIMEOUT_H) return onValidationFailure(pr, issue, slug, [`Copilot 작업이 ${WORKING_TIMEOUT_H}시간 넘게 끝나지 않음`], undefined, { noFix: true });
    return { outcome: "skip", detail: "Copilot 작업 중" };
  }
  if (st.kind === "none") return { outcome: "skip", detail: "Copilot 이벤트 없음(Copilot 이 연 PR 이 아니면 사람이 병합)" };
  if (st.kind === "failed") return onValidationFailure(pr, issue, slug, [`Copilot 세션이 실패로 종료됨(${st.event})`], undefined, { noFix: true });
  if (st.kind === "unknown") {
    if (hours(st.at) > WORKING_TIMEOUT_H) return onValidationFailure(pr, issue, slug, [`알 수 없는 Copilot 이벤트(${st.event}) 후 ${WORKING_TIMEOUT_H}시간 넘게 진행 없음`], undefined, { noFix: true });
    return { outcome: "skip", detail: `알 수 없는 Copilot 이벤트(${st.event})` };
  }
  if (hours(pr.updated_at) < 0.05) return { outcome: "skip", detail: "방금 갱신됨(3분 디바운스)" };
  const cs = await gh.paginate(`${gh.base}/issues/${pr.number}/comments`, 3);
  const lastFix = cs.filter((c) => (c.body || "").includes("<!-- catblog-fix-round -->")).pop();
  if (lastFix && new Date(lastFix.created_at) > new Date(st.at)) { // 수정 요청 뒤 Copilot 이 아직 새로 끝내지 않음
    if (hours(lastFix.created_at) > WORKING_TIMEOUT_H) return onValidationFailure(pr, issue, slug, ["수정 요청 후 Copilot 이 응답하지 않음"], cs, { noFix: true });
    return { outcome: "skip", detail: "수정 요청 후 Copilot 응답 대기" };
  }

  // 1) 변경 파일 허용목록: 정확히 ko/en 2개(추가만). 이미지·상태 파일은 master 에서 이미 준비되므로 PR 이 건드리지 않는다.
  const koPath = `_chapters/catblog-${slug}.md`, enPath = `_chapters_en/catblog-${slug}.md`;
  const files = await gh.paginate(`${gh.base}/pulls/${pr.number}/files`, 5);
  const bad = files.filter((f) => !(f.status === "added" && (f.filename === koPath || f.filename === enPath)));
  if (bad.length) return onValidationFailure(pr, issue, slug, [`허용되지 않은 변경 파일: ${bad.slice(0, 5).map((f) => `${f.filename}(${f.status})`).join(", ")} — ${koPath}, ${enPath} 두 파일만 추가해야 함`], cs);
  const koFile = files.find((f) => f.filename === koPath), enFile = files.find((f) => f.filename === enPath);
  if (!koFile || !enFile) return onValidationFailure(pr, issue, slug, [`${!koFile ? koPath : ""} ${!enFile ? enPath : ""} 가 없음`.trim()], cs);

  // 2) 내용 검증(원문은 master 에 스테이징된 incoming/<slug>.md)
  const item = manifest.items.find((i) => i.slug === slug);
  const origKo = await rawAt(koPath, pr.head.sha), origEn = await rawAt(enPath, pr.head.sha);
  const fx = autofix({ koText: origKo, enText: origEn, publishedYmd: item?.source_published || parseFrontMatter(origKo)?.fm.source_published, slug, root: ROOT });
  const srcPath = join(SYNC_DIR, "incoming", `${slug}.md`);
  const v = validatePost({ slug, koText: fx.koText, enText: fx.enText, srcText: existsSync(srcPath) ? readFileSync(srcPath, "utf8") : null, item });
  if (!v.ok) return onValidationFailure(pr, issue, slug, v.errors, cs);
  const gate = buildGate(slug, fx.koText, fx.enText);
  if (gate?.env) throw new Error(gate.message); // 글과 무관한 환경 오류는 수정 요청 없이 알림만(다음 실행이 재시도)
  if (gate) return onValidationFailure(pr, issue, slug, [gate.message], cs);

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
  mergedNow.add(slug);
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
    const fx = autofix({ koText: await rawAt(kp, pr.head.sha), enText: await rawAt(ep, pr.head.sha), publishedYmd: item?.source_published, legacy: true, slug, root: ROOT });
    const srcPath = join(SYNC_DIR, "incoming", `${slug}.md`);
    const v = validatePost({ slug, koText: fx.koText, enText: fx.enText, srcText: existsSync(srcPath) ? readFileSync(srcPath, "utf8") : null, item, legacy: true });
    if (v.ok) ok++;
    console.log(`${v.ok ? "PASS" : "FAIL"} ${slug} autofix=[${fx.changes.join(", ")}]${v.errors.map((e) => `\n   ERROR ${e}`).join("")}`);
  }
  console.log(`PR #${n}: ${ok}/${slugs.length} 통과 (병합은 하지 않음)`);
}

async function main() {
  if (A["build-selftest"]) return buildSelftest();
  if (MODE === "off" && !A.legacy) { console.log("CATBLOG_AUTOPUBLISH=off — 자동 게시 일시 중지."); return; }
  if (A.legacy) { if (!ONLY) throw new Error("--legacy 는 --pr N 과 함께 사용"); return legacyReport(ONLY); }
  if (DRY) console.log("[dry-run] 판정만 수행하고 병합·닫기·댓글 등 쓰기 호출은 하지 않습니다(병합은 CATBLOG_AUTOPUBLISH=on 이고 --dry-run 이 아닐 때만).");
  const defaultBranch = (await gh.rest("GET", gh.base)).default_branch;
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
      const r = await handlePr(pr, slug, issue, defaultBranch);
      results.push({ slug, pr: pr.number, ...r });
    } catch (e) { results.push({ slug: `#${pr.number}`, pr: pr.number, outcome: "error", detail: e.message }); events.push(`⚠️ PR #${pr.number} 처리 중 오류: ${noMention(e.message).slice(0, 160)}`); }
  }
  // PR 없이 오래된 열린 이슈(에이전트가 PR 을 못 열었음) → 닫고 다음 감지에서 재시도
  if (!ONLY) {
    for (const i of await gh.paginate(`${gh.base}/issues?labels=catblog-sync&state=open`, 3)) {
      const slug = (i.body || "").match(MARK_RE)?.[1];
      if (i.pull_request || !slug || mapped.has(slug) || hours(i.created_at) < ISSUE_TIMEOUT_H || i.labels.some((l) => l.name === "hold")) continue;
      if (DRY) { results.push({ slug, pr: "-", outcome: "would-close-issue", detail: `이슈 #${i.number} 에 ${ISSUE_TIMEOUT_H}시간 넘게 PR 없음` }); continue; }
      await gh.rest("POST", `${gh.base}/issues/${i.number}/comments`, { body: `<!-- catblog-validation -->\nPR 이 ${ISSUE_TIMEOUT_H}시간 안에 열리지 않아 닫습니다(다음 감지 주기에 재시도).\n- Copilot 세션이 PR 을 만들지 못함` });
      await gh.rest("PATCH", `${gh.base}/issues/${i.number}`, { state: "closed", state_reason: "not_planned" });
      events.push(`⏱️ ${slug}: 이슈 #${i.number} 에 PR 이 없어 닫음(재시도 예정)`);
    }
  }
  const md = `### catblog publish${DRY ? " (dry-run)" : ""}\n` + (results.length ? results.map((r) => `- #${r.pr} ${r.slug}: **${r.outcome}** ${r.detail || ""}`).join("\n") : "- 처리할 PR 없음");
  console.log(md); summary(md);
  if (LIVE) {
    if (results.some((r) => r.outcome === "merged") && !PAT) {
      await gh.rest("POST", `${gh.base}/actions/workflows/jekyll-gh-pages.yml/dispatches`, { ref: defaultBranch }); // GITHUB_TOKEN 병합은 push 워크플로를 깨우지 않는다
    }
    await notifyStatus(gh, events);
  }
}

main().catch((e) => { console.error(`::error::${e.message}`); process.exit(1); });
