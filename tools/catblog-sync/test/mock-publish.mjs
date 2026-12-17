// tools/catblog-sync/test/mock-publish.mjs — publish.test.mjs 가 자식 프로세스로 실행하는 헬퍼(직접 실행 대상 아님).
// 가짜 GitHub API·임시 리포 루트로 publish.mjs 의 main() 을 실행하고 호출 목록·출력·작업 트리 상태를 `RESULT_JSON:` 한 줄로 낸다.
// 입력: MOCK_CMD(select|finish|cleanup|judge) · MOCK_ARGS(추가 인자) · MOCK_CONFIG(JSON, 아래 D 의 덮어쓰기). MOCK_CMD 가 없으면 아무것도 하지 않는다.
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const mockCmd = process.env.MOCK_CMD;
if (mockCmd) {
  const D = {
    slug: "demo-post", date: "2026-12-16", patInUse: true, fileType: "file", issueAuthor: "o",
    pr: { number: 12, draft: true, labels: [], body: "- Fixes #7", ageH: 2, updatedAgoH: 1, changed_files: 2, headSha: "a".repeat(40), headShaAtFinish: null, headRef: "copilot/demo", baseRef: "master", state: "open" },
    issue: { number: 7, state: "open", labels: ["catblog-sync"], marker: true, ageH: 5 },
    timeline: "normal", comments: [], files: "exact", content: "good", source: true, manifest: true, site: true, report: null, runs: "ok", mergeStatuses: [200], otherPrs: [], recentIssues: 0, recentFixes: 0,
  };
  const C = process.env.MOCK_CONFIG ? JSON.parse(process.env.MOCK_CONFIG) : {};
  const cfg = { ...D, ...C, pr: { ...D.pr, ...(C.pr || {}) }, issue: { ...D.issue, ...(C.issue || {}) } };
  const root = mkdtempSync(join(tmpdir(), "catblog-mock-")), slug = cfg.slug, url = `https://microsoft.github.io/mcscatblog/posts/${slug}/`;
  const sync = join(root, "tools/catblog-sync");
  for (const d of ["incoming", "../../_chapters", "../../_chapters_en"]) mkdirSync(join(sync, d), { recursive: true });
  writeFileSync(join(sync, "incoming/_manifest.json"), JSON.stringify({ items: cfg.manifest ? [{ slug, source_published: cfg.date, source_author: "someone", source_url: url, images: [] }] : [] }));
  const enBody = `\n<div class="info-box note" markdown="1">\n**Translated article** — [Original](${url}) by someone\n</div>\n\n## Intro\n\n${"This article explains in detail how the agent works in English. ".repeat(14)}\n`;
  if (cfg.source) writeFileSync(join(sync, `incoming/${slug}.md`), `---\ntitle: T\ndate: ${cfg.date}\nauthor: someone\n---\n${enBody}`);
  const fm = (lang) => `---\nlayout: "chapter"\n${lang === "en" ? "lang: en\n" : ""}date: ${cfg.date}\ntitle: "T"\nshort_title: "S"\ndescription: "D"\norder: ${cfg.date.replace(/-/g, "")}\ncategory: "catblog"\nsource_url: "${url}"\nsource_author: "someone"\nsource_published: "${cfg.date}"\nsource_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"\ncanonical_url: "${url}"\n---\n`;
  let ko = fm("ko") + `\n<div class="info-box note" markdown="1">\n**원문 번역 게시물** — [원문](${url}) someone\n</div>\n\n## 소개\n\n${"이 글은 에이전트의 동작 방식을 한국어로 자세히 설명합니다. ".repeat(14)}\n`;
  const en = fm("en") + enBody;
  if (cfg.content === "bad") ko = ko.replace(/^date:.*\n/m, "") + "\n<script>alert(1)</script>\n"; // date 누락(autofix 로 교정 가능) + 금지 태그
  const outFile = join(root, "gh-output.txt"), reportFile = join(root, "check-images.json"), renderFile = join(root, "check-render.json");
  if (mockCmd === "finish" || mockCmd === "cleanup") {
    writeFileSync(join(root, `_chapters/catblog-${slug}.md`), ko); writeFileSync(join(root, `_chapters_en/catblog-${slug}.md`), en);
    if (cfg.site) for (const p of [`chapters/catblog-${slug}`, `en/chapters/catblog-${slug}`]) { mkdirSync(join(root, "_site", p), { recursive: true }); writeFileSync(join(root, "_site", p, "index.html"), "<html></html>"); }
    if (cfg.report) writeFileSync(reportFile, JSON.stringify(cfg.report));
    if (cfg.renderReport) writeFileSync(renderFile, JSON.stringify(cfg.renderReport));
  }
  Object.assign(process.env, { CATBLOG_ROOT: root, GH_TOKEN: "x", GITHUB_REPOSITORY: "o/r", GITHUB_OUTPUT: outFile, CATBLOG_PAT_IN_USE: String(cfg.patInUse), CATBLOG_RETRY_BASE_MS: "1" });
  delete process.env.GITHUB_STEP_SUMMARY;
  if (mockCmd === "finish" || mockCmd === "cleanup") Object.assign(process.env, { SEL_PR: process.env.SEL_PR ?? String(cfg.pr.number), SEL_ISSUE: process.env.SEL_ISSUE ?? String(cfg.issue.number), SEL_SLUG: process.env.SEL_SLUG ?? slug, SEL_SHA: process.env.SEL_SHA ?? cfg.pr.headSha, SEL_LIVE: process.env.SEL_LIVE ?? "true", IMAGES_REPORT: reportFile, RENDER_REPORT: renderFile });

  const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString(), P = cfg.pr, n = P.number;
  const ev = (name, h) => ({ event: name, created_at: ago(h) });
  const timelines = {
    normal: [ev("copilot_work_started", 1.5), ev("copilot_work_finished", 1.2)], none: [], working: [ev("copilot_work_started", 1.5)], stuck: [ev("copilot_work_started", 7)],
    nested: [ev("copilot_work_started", 3), ev("copilot_work_started", 2), ev("copilot_work_finished", 1.5)], // 시작 2·종료 1 → 아직 1개 진행 중
    failed: [ev("copilot_work_started", 3), ev("copilot_work_finished_failure", 2)],
    "old-pr-new-session": [ev("copilot_work_started", 20), ev("copilot_work_finished", 19), ev("copilot_work_started", 0.5)],
  };
  const files = { exact: [{ filename: `_chapters/catblog-${slug}.md`, status: "added" }, { filename: `_chapters_en/catblog-${slug}.md`, status: "added" }], extra: [{ filename: `_chapters/catblog-${slug}.md`, status: "added" }, { filename: `_chapters_en/catblog-${slug}.md`, status: "added" }, { filename: "tools/catblog-sync/state.json", status: "modified" }], none: [] };
  const run = (status, conclusion, h) => ({ id: 1, run_number: 5, status, conclusion, created_at: ago(h) });
  const runs = { ok: [run("completed", "success", 1)], failed: [run("completed", "failure", 1), run("completed", "success", 2)], active: [run("in_progress", null, 0.1), run("completed", "success", 1)] }[cfg.runs];
  const prObj = (sha) => ({ number: n, draft: P.draft, node_id: "PR_x", body: P.body, state: P.state, labels: P.labels.map((name) => ({ name })), created_at: ago(P.ageH), updated_at: ago(P.updatedAgoH), changed_files: P.changed_files, base: { ref: P.baseRef }, head: { sha, ref: P.headRef, repo: { full_name: "o/r" } } });
  const issueObj = () => ({ number: cfg.issue.number, user: { login: cfg.issueAuthor }, state: cfg.issue.state, labels: cfg.issue.labels.map((name) => ({ name })), body: cfg.issue.marker ? `<!-- catblog-sync:slug=${slug} -->` : "no marker", created_at: ago(cfg.issue.ageH) });
  const calls = [], mergeSeq = [...cfg.mergeStatuses];
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
  globalThis.fetch = async (u, init = {}) => {
    const path = String(u).replace("https://api.github.com", ""), m = init.method || "GET", bare = path.split("?")[0];
    calls.push({ m, path: bare, body: init.body ? String(init.body).slice(0, 700) : undefined });
    if (path === "/graphql") return json({ data: { markPullRequestReadyForReview: { pullRequest: { isDraft: false } } } });
    if (m === "GET") {
      if (bare === "/repos/o/r") return json({ default_branch: "master" });
      if (bare === "/repos/o/r/pulls") return json([prObj(P.headSha), ...cfg.otherPrs]);
      if (bare === `/repos/o/r/pulls/${n}`) return json(prObj(mockCmd === "finish" && P.headShaAtFinish ? P.headShaAtFinish : P.headSha));
      if (bare === `/repos/o/r/pulls/${n}/files`) return json(files[cfg.files]);
      const other = bare.match(/^\/repos\/o\/r\/pulls\/(\d+)\/files$/);
      if (other) return json(cfg.otherPrs.find((p) => p.number === Number(other[1]))?.files ?? []);
      if (bare === `/repos/o/r/issues/${cfg.issue.number}`) return json(issueObj());
      if (bare === "/repos/o/r/issues" && path.includes("labels=catblog-sync")) return json(cfg.issue.state === "open" && cfg.issue.marker ? [issueObj(), ...Array.from({ length: cfg.recentIssues }, (_, i) => ({ number: 100 + i, state: "closed", body: "<!-- catblog-sync:slug=x -->", created_at: ago(1) }))] : []);
      if (bare === "/repos/o/r/issues" && path.includes("labels=catblog-status")) return json([{ number: 99 }]);
      if (bare === "/repos/o/r/issues/comments") return json(Array.from({ length: cfg.recentFixes }, () => ({ body: "<!-- catblog-fix-round -->", created_at: ago(1) })));
      if (bare === `/repos/o/r/issues/${n}/timeline`) return json(timelines[cfg.timeline]);
      if (bare === `/repos/o/r/issues/${n}/comments`) return json(cfg.comments.map((c) => ({ body: c.body, created_at: ago(c.ageH) })));
      if (bare === "/repos/o/r/issues/99/comments") return json([]);
      if (bare.startsWith("/repos/o/r/actions/workflows/")) return json({ workflow_runs: runs });
      const b64 = (t) => json({ type: cfg.fileType, encoding: "base64", size: Buffer.byteLength(t), content: Buffer.from(t).toString("base64") });
      if (bare.includes("/contents/_chapters_en/")) return b64(en);
      if (bare.includes("/contents/_chapters/")) return b64(ko);
    }
    if (m === "PUT" && bare.endsWith(`/pulls/${n}/merge`)) { const s = mergeSeq.length > 1 ? mergeSeq.shift() : mergeSeq[0]; return s === 200 ? json({ merged: true }) : json({ message: "Pull Request is not mergeable" }, s); }
    if (m === "DELETE") return new Response(null, { status: 204 });
    if (m === "POST" || m === "PATCH") return json({ number: 1 });
    return json({ message: `unmocked ${m} ${path}` }, 404);
  };
  const { main } = await import("../publish.mjs");
  const argv = [mockCmd, ...(process.env.MOCK_ARGS || "").split(" ").filter(Boolean)];
  let error = null;
  try { await main(argv, process.env); } catch (e) { error = String(e.message); }
  const outputs = existsSync(outFile) ? Object.fromEntries(readFileSync(outFile, "utf8").split("\n").filter(Boolean).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)])) : {};
  const tree = { ko: existsSync(join(root, `_chapters/catblog-${slug}.md`)), en: existsSync(join(root, `_chapters_en/catblog-${slug}.md`)) };
  console.log(`RESULT_JSON:${JSON.stringify({ calls, outputs, tree, error })}`);
}
