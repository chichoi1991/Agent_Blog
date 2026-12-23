// tools/catblog-sync/test/mock-publish.mjs — publish.test.mjs 가 자식 프로세스로 실행하는 헬퍼(직접 실행 대상 아님).
// 가짜 GitHub API 와 임시 리포 루트로 publish.mjs 의 main() 을 실행하고 호출 목록·출력·작업 트리 상태를 `RESULT_JSON:` 한 줄로 낸다.
// 실제 API 처럼 동작하도록 쿼리(state·labels·since·ref·per_page·page)를 반영하고, 이슈·댓글에는 user·author_association 을 싣는다.
// 입력: MOCK_CMD(select|finish|cleanup|judge|report) · MOCK_ARGS(추가 인자) · MOCK_CONFIG(JSON, 아래 D 의 덮어쓰기). MOCK_CMD 가 없으면 아무것도 하지 않는다.
//
//   시나리오 = { slug, date, pr, issue, issueAuthor, timeline, comments, files, content, source, manifest, noPr, published }
//   최상위 설정이 기본(주) 시나리오이고, extra: [{ slug, pr:{number…}, issue:{number…}, … }] 로 후보 PR 을 더 추가한다(기본값은 주 시나리오와 같다).
//   comments 항목: { body, ageH, user?, assoc? } — user 를 생략하면 봇(= 소유자 "o"), 타인은 { user: "mallory", assoc: "NONE" }.
//   failOn: ["PATCH /repos/o/r/pulls/12", "GET /repos/o/r/pulls/12=404", …] — 해당 호출에 500(또는 =뒤의 상태 코드)을 돌려준다(부분 실패 주입).
//   koRaw: base64 — 주 시나리오 ko 파일의 contents 응답 바이트를 바꾼다(잘못된 UTF-8 등) · sizeDelta: 응답 size 를 실제 바이트 수와 어긋나게 한다.
//   otherPrs: 시나리오 없이 PR 목록에만 있는 원시 PR 객체(+ files) — 이슈 연결이 없는 Copilot PR·catblog 와 무관한 PR 등.
//   flood: { prComments: N, repoComments: N } — 타인의 스팸 댓글 N 개를 더한다(페이지네이션·잘림 방어 확인용). repoComments 는 저장소 전체 댓글 목록(2차 경로)에만 나타난다.
//   ownFlood: N — 신뢰 작성자 본인이 다른 저장소에 남긴 최근 댓글 N 개(본인 댓글 조회 1차 경로의 저장소 필터·상한 확인용) · ownCommentsFail: true — 그 조회(GraphQL)를 실패시켜 2차로 넘어가게 한다.
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const mockCmd = process.env.MOCK_CMD;
if (mockCmd) {
  const D = {
    slug: "demo-post", date: "2026-12-16", patInUse: true, fileType: "file", issueAuthor: "o",
    pr: { number: 12, draft: true, labels: [], body: null, ageH: 2, updatedAgoH: 1, changed_files: 2, headSha: "a".repeat(40), headShaAtFinish: null, headRef: "copilot/demo", baseRef: "master", state: "open" },
    issue: { number: 7, state: "open", labels: ["catblog-sync"], marker: true, ageH: 5 },
    timeline: "normal", comments: [], files: "exact", content: "good", source: true, manifest: true, noPr: false, published: false,
    site: true, report: null, renderReport: null, runs: "ok", mergeStatuses: [200], extra: [], otherPrs: [],
    recentIssues: 0, recentFixes: 0, strangerIssues: 0, strangerFixes: 0, ownFlood: 0, ownCommentsFail: false, repoLabels: ["catblog-sync", "automated", "catblog-status", "catblog-failed", "hold"],
    statusIssue: true, statusIssueUser: "o", statusComments: [], failOn: [], flood: {},
  };
  const C = process.env.MOCK_CONFIG ? JSON.parse(process.env.MOCK_CONFIG) : {};
  const cfg = { ...D, ...C, pr: { ...D.pr, ...(C.pr || {}) }, issue: { ...D.issue, ...(C.issue || {}) } };
  const root = mkdtempSync(join(tmpdir(), "catblog-mock-")), sync = join(root, "tools/catblog-sync");
  for (const d of ["incoming", "../../_chapters", "../../_chapters_en"]) mkdirSync(join(sync, d), { recursive: true });
  const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();

  // ---- 시나리오(주 + extra) ----
  const mk = (src, isPrimary) => {
    const s = { ...cfg, ...src, pr: { ...cfg.pr, ...(src.pr || {}) }, issue: { ...cfg.issue, ...(src.issue || {}) } };
    if (!isPrimary) { s.pr.body = src.pr?.body ?? null; s.pr.headRef = src.pr?.headRef ?? `copilot/${s.slug}`; s.issue.marker = src.issue?.marker ?? true; s.comments = src.comments ?? []; s.timeline = src.timeline ?? "normal"; s.files = src.files ?? "exact"; s.content = src.content ?? "good"; s.noPr = src.noPr ?? false; s.published = src.published ?? false; s.source = src.source ?? true; s.manifest = src.manifest ?? true; s.issueAuthor = src.issueAuthor ?? "o"; }
    s.pr.body = s.pr.body ?? `- Fixes #${s.issue.number}`;
    s.url = `https://microsoft.github.io/mcscatblog/posts/${s.slug}/`;
    return s;
  };
  const scenarios = [mk({}, true), ...cfg.extra.map((e) => mk(e, false))];
  const fm = (s, lang) => `---\nlayout: "chapter"\n${lang === "en" ? "lang: en\n" : ""}date: ${s.date}\ntitle: "T"\nshort_title: "S"\ndescription: "D"\norder: ${s.date.replace(/-/g, "")}\ncategory: "catblog"\nsource_url: "${s.url}"\nsource_author: "someone"\nsource_published: "${s.date}"\nsource_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"\ncanonical_url: "${s.url}"\n---\n`;
  for (const s of scenarios) {
    s.enBody = `\n<div class="info-box note" markdown="1">\n**Translated article** — [Original](${s.url}) by someone\n</div>\n\n## Intro\n\n${"This article explains in detail how the agent works in English. ".repeat(14)}\n`;
    s.ko = fm(s, "ko") + `\n<div class="info-box note" markdown="1">\n**원문 번역 게시물** — [원문](${s.url}) someone\n</div>\n\n## 소개\n\n${"이 글은 에이전트의 동작 방식을 한국어로 자세히 설명합니다. ".repeat(14)}\n`;
    s.en = fm(s, "en") + s.enBody;
    if (s.content === "bad") s.ko = s.ko.replace(/^date:.*\n/m, "") + "\n<script>alert(1)</script>\n"; // date 누락(autofix 로 교정 가능) + 금지 태그
    if (s.manifest) s.item = { slug: s.slug, source_published: s.date, source_author: "someone", source_url: s.url, images: [] };
    if (s.source) writeFileSync(join(sync, `incoming/${s.slug}.md`), `---\ntitle: T\ndate: ${s.date}\nauthor: someone\n---\n${s.enBody}`);
    if (s.published) { writeFileSync(join(root, `_chapters/catblog-${s.slug}.md`), s.ko); writeFileSync(join(root, `_chapters_en/catblog-${s.slug}.md`), s.en); }
  }
  writeFileSync(join(sync, "incoming/_manifest.json"), JSON.stringify({ items: scenarios.filter((s) => s.manifest).map((s) => s.item) }));
  const P = scenarios[0], slug = P.slug, n = P.pr.number;
  const outFile = join(root, "gh-output.txt"), reportFile = join(root, "check-images.json"), renderFile = join(root, "check-render.json");
  if (mockCmd === "finish" || mockCmd === "cleanup") {
    writeFileSync(join(root, `_chapters/catblog-${slug}.md`), P.ko); writeFileSync(join(root, `_chapters_en/catblog-${slug}.md`), P.en);
    if (cfg.site) for (const p of [`chapters/catblog-${slug}`, `en/chapters/catblog-${slug}`]) { mkdirSync(join(root, "_site", p), { recursive: true }); writeFileSync(join(root, "_site", p, "index.html"), "<html></html>"); }
    if (cfg.report) writeFileSync(reportFile, JSON.stringify(cfg.report));
    if (cfg.renderReport) writeFileSync(renderFile, JSON.stringify(cfg.renderReport));
  }
  Object.assign(process.env, { CATBLOG_ROOT: root, GH_TOKEN: "x", GITHUB_REPOSITORY: "o/r", GITHUB_OUTPUT: outFile, CATBLOG_PAT_IN_USE: String(cfg.patInUse), CATBLOG_RETRY_BASE_MS: "1" });
  delete process.env.GITHUB_STEP_SUMMARY;
  if (mockCmd === "finish" || mockCmd === "cleanup") Object.assign(process.env, { SEL_PR: process.env.SEL_PR ?? String(n), SEL_ISSUE: process.env.SEL_ISSUE ?? String(P.issue.number), SEL_SLUG: process.env.SEL_SLUG ?? slug, SEL_SHA: process.env.SEL_SHA ?? P.pr.headSha, SEL_LIVE: process.env.SEL_LIVE ?? "true", IMAGES_REPORT: reportFile, RENDER_REPORT: renderFile });

  // ---- 가짜 API 데이터 ----
  const ev = (name, h) => ({ event: name, created_at: ago(h) });
  const timelines = {
    normal: [ev("copilot_work_started", 1.5), ev("copilot_work_finished", 1.2)], none: [], working: [ev("copilot_work_started", 1.5)], stuck: [ev("copilot_work_started", 7)],
    nested: [ev("copilot_work_started", 3), ev("copilot_work_started", 2), ev("copilot_work_finished", 1.5)], // 시작 2·종료 1 → 아직 1개 진행 중
    failed: [ev("copilot_work_started", 3), ev("copilot_work_finished_failure", 2)],
    "old-pr-new-session": [ev("copilot_work_started", 20), ev("copilot_work_finished", 19), ev("copilot_work_started", 0.5)],
  };
  const files = (s) => ({ exact: [{ filename: `_chapters/catblog-${s.slug}.md`, status: "added" }, { filename: `_chapters_en/catblog-${s.slug}.md`, status: "added" }], extra: [{ filename: `_chapters/catblog-${s.slug}.md`, status: "added" }, { filename: `_chapters_en/catblog-${s.slug}.md`, status: "added" }, { filename: "tools/catblog-sync/state.json", status: "modified" }], none: [], both: [{ filename: "_chapters/catblog-a-post.md", status: "added" }, { filename: "_chapters/catblog-b-post.md", status: "added" }] }[s.files]);
  const run = (status, conclusion, h) => ({ id: 1, run_number: 5, status, conclusion, created_at: ago(h) });
  const runs = { ok: [run("completed", "success", 1)], failed: [run("completed", "failure", 1), run("completed", "success", 2)], active: [run("in_progress", null, 0.1), run("completed", "success", 1)] }[cfg.runs];
  const assocOf = (login) => (login === "o" ? "OWNER" : "NONE");
  const userOf = (login) => ({ login, type: "User" });
  const prObj = (s, sha) => ({ number: s.pr.number, draft: s.pr.draft, node_id: "PR_x", body: s.pr.body, state: s.pr.state, user: userOf("Copilot"), labels: s.pr.labels.map((name) => ({ name })), created_at: ago(s.pr.ageH), updated_at: ago(s.pr.updatedAgoH), changed_files: s.pr.changed_files, base: { ref: s.pr.baseRef }, head: { sha, ref: s.pr.headRef, repo: { full_name: "o/r" } } });
  const issueObj = (s) => ({ number: s.issue.number, user: userOf(s.issueAuthor), author_association: assocOf(s.issueAuthor), state: s.issue.state, labels: s.issue.labels.map((name) => ({ name })), body: s.issue.marker ? `<!-- catblog-sync:slug=${s.slug} -->` : "no marker", created_at: ago(s.issue.ageH), updated_at: ago(s.issue.ageH) });
  const commentObj = (c, i) => { const login = c.user ?? "o"; return { id: 1000 + i, user: userOf(login), author_association: c.assoc ?? assocOf(login), body: c.body, created_at: ago(c.ageH ?? 1), updated_at: ago(c.ageH ?? 1) }; };
  const listComments = (arr) => [...arr].sort((a, b) => (b.ageH ?? 1) - (a.ageH ?? 1)).map(commentObj);
  const spam = (count) => Array.from({ length: count }, (_, i) => ({ body: `spam ${i} <!-- catblog-fix-round --> <!-- catblog-merge-failure -->`, ageH: 30 + i / 1000, user: "mallory", assoc: "NONE" }));
  const recentIssueObjs = [
    ...Array.from({ length: cfg.recentIssues }, (_, i) => ({ number: 100 + i, state: "closed", user: userOf("o"), author_association: "OWNER", labels: [{ name: "catblog-sync" }], body: "<!-- catblog-sync:slug=x -->", created_at: ago(1), updated_at: ago(1) })),
    ...Array.from({ length: cfg.strangerIssues }, (_, i) => ({ number: 200 + i, state: "closed", user: userOf("mallory"), author_association: "NONE", labels: [{ name: "catblog-sync" }], body: "<!-- catblog-sync:slug=y -->", created_at: ago(1), updated_at: ago(1) })),
  ];
  const repoComments = [
    ...Array.from({ length: cfg.recentFixes }, () => ({ body: "<!-- catblog-fix-round -->", ageH: 1, user: "o" })),
    ...Array.from({ length: cfg.strangerFixes }, () => ({ body: "<!-- catblog-fix-round -->", ageH: 1, user: "mallory", assoc: "NONE" })),
    ...spam(cfg.flood.repoComments ?? 0).map((c) => ({ ...c, ageH: 1 })),
  ];
  const calls = [], mergeSeq = [...cfg.mergeStatuses], created = [];
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
  const sc = (num) => scenarios.find((s) => s.pr.number === num), scByIssue = (num) => scenarios.find((s) => s.issue.number === num), scBySlug = (sl) => scenarios.find((s) => s.slug === sl);

  globalThis.fetch = async (u, init = {}) => {
    const url = new URL(String(u)), path = url.pathname, q = url.searchParams, m = init.method || "GET";
    calls.push({ m, path, query: url.search.slice(1), body: init.body ? String(init.body).slice(0, 6000) : undefined });
    const page = (arr) => { const per = Number(q.get("per_page") || 30), pg = Number(q.get("page") || 1); return arr.slice((pg - 1) * per, pg * per); };
    const fail = cfg.failOn.map((f) => f.match(/^(\S+ \S+?)(?:=(\d+))?$/)).find((x) => x && x[1] === `${m} ${path}`);
    if (fail) return json({ message: "injected failure" }, Number(fail[2] ?? 500));
    if (path === "/graphql") {
      const gq = JSON.parse(init.body || "{}");
      if (/issueComments/.test(gq.query || "")) { // 신뢰 작성자 본인의 댓글(GraphQL User.issueComments) — 전 저장소, 최근 수정 순
        if (cfg.ownCommentsFail) return json({ errors: [{ message: "injected own-comments failure" }] });
        const after = Number(gq.variables?.after ?? 0), mkc = (h, repo) => ({ createdAt: ago(h), updatedAt: ago(h), body: "<!-- catblog-fix-round -->", repository: { nameWithOwner: repo } });
        const own = [...Array.from({ length: cfg.recentFixes }, () => mkc(1, "o/r")), ...Array.from({ length: cfg.ownFlood }, (_, i) => mkc(1.5 + i / 100000, "o/elsewhere"))].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        return json({ data: { user: { issueComments: { pageInfo: { hasNextPage: after + 100 < own.length, endCursor: String(after + 100) }, nodes: own.slice(after, after + 100) } } } });
      }
      return json({ data: { markPullRequestReadyForReview: { pullRequest: { isDraft: false } } } });
    }
    if (m === "GET") {
      if (path === "/repos/o/r") return json({ default_branch: "master" });
      if (path === "/repos/o/r/pulls") return json(page([...scenarios.filter((s) => !s.noPr && s.pr.state === (q.get("state") || "open")).map((s) => prObj(s, s.pr.headSha)), ...cfg.otherPrs]));
      let mm = path.match(/^\/repos\/o\/r\/pulls\/(\d+)$/);
      if (mm) { const s = sc(Number(mm[1])); if (s) return json(prObj(s, mockCmd === "finish" && s === P && s.pr.headShaAtFinish ? s.pr.headShaAtFinish : s.pr.headSha)); const o = cfg.otherPrs.find((p) => p.number === Number(mm[1])); return o ? json(o) : json({ message: "Not Found" }, 404); }
      mm = path.match(/^\/repos\/o\/r\/pulls\/(\d+)\/files$/);
      if (mm) { const s = sc(Number(mm[1])); if (s) return json(page(files(s))); return json(page(cfg.otherPrs.find((p) => p.number === Number(mm[1]))?.files ?? [])); }
      if (path === "/repos/o/r/issues") {
        const state = q.get("state") || "open", since = q.get("since");
        if (q.get("labels") === "catblog-status") return json(page(cfg.statusIssue && state !== "closed" ? [{ number: 99, user: userOf(cfg.statusIssueUser), author_association: assocOf(cfg.statusIssueUser), labels: [{ name: "catblog-status" }], state: "open" }] : []));
        if (q.get("labels") === "catblog-sync") {
          const all = [...scenarios.filter((s) => s.issue.state !== "none").map(issueObj), ...recentIssueObjs].filter((i) => i.labels.some((l) => l.name === "catblog-sync"));
          return json(page(all.filter((i) => (state === "all" || i.state === state) && (!since || i.updated_at >= since))));
        }
        return json([]);
      }
      mm = path.match(/^\/repos\/o\/r\/issues\/(\d+)$/);
      if (mm) { const s = scByIssue(Number(mm[1])); return s ? json(issueObj(s)) : json({ message: "Not Found" }, 404); }
      if (path === "/repos/o/r/issues/comments") { const since = q.get("since"); return json(page(listComments(repoComments).filter((c) => !since || c.updated_at >= since))); }
      mm = path.match(/^\/repos\/o\/r\/issues\/(\d+)\/timeline$/);
      if (mm) { const s = sc(Number(mm[1])); return s ? json(page(timelines[s.timeline])) : json([]); }
      mm = path.match(/^\/repos\/o\/r\/issues\/(\d+)\/comments$/);
      if (mm) {
        const num = Number(mm[1]), since = q.get("since");
        let list = [];
        if (num === 99) list = cfg.statusComments; else { const s = sc(num); const si = scByIssue(num); if (s) list = [...s.comments, ...spam(num === n ? (cfg.flood.prComments ?? 0) : 0)]; else if (si) list = si.issueComments ?? []; }
        return json(page(listComments(list).filter((c) => !since || c.updated_at >= since)));
      }
      if (path.startsWith("/repos/o/r/actions/workflows/")) return json({ workflow_runs: runs });
      if (path === "/repos/o/r/labels") return json(page(cfg.repoLabels.map((name) => ({ name }))));
      mm = path.match(/^\/repos\/o\/r\/contents\/(.+)$/);
      if (mm) {
        const file = decodeURIComponent(mm[1]), sl = file.match(/^_chapters(?:_en)?\/catblog-(.+)\.md$/)?.[1], s = sl && scBySlug(sl);
        if (!s || q.get("ref") !== s.pr.headSha) return json({ message: "No commit found for the ref " + q.get("ref") }, 404); // ref 를 실제 API 처럼 반영: PR head sha 가 아니면 404
        const isEn = file.startsWith("_chapters_en/");
        const buf = !isEn && s.koRaw ? Buffer.from(s.koRaw, "base64") : Buffer.from(isEn ? s.en : s.ko);
        return json({ type: cfg.fileType, encoding: "base64", size: buf.length + (s.sizeDelta ?? 0), content: buf.toString("base64") });
      }
    }
    if (m === "PUT" && path.endsWith(`/pulls/${n}/merge`)) { const s = mergeSeq.length > 1 ? mergeSeq.shift() : mergeSeq[0]; return s === 200 ? json({ merged: true }) : json({ message: "Pull Request is not mergeable" }, s); }
    if (m === "DELETE") return new Response(null, { status: 204 });
    if (m === "POST" && path === "/repos/o/r/labels") { const b = JSON.parse(init.body); created.push(b.name); return json({ name: b.name }, 201); }
    if (m === "POST" && path === "/repos/o/r/issues") return json({ number: 900 + calls.length, node_id: "I_x" }, 201);
    if (m === "POST" || m === "PATCH") return json({ number: 1 });
    return json({ message: `unmocked ${m} ${path}` }, 404);
  };
  const { main } = await import("../publish.mjs");
  const argv = [mockCmd, ...(process.env.MOCK_ARGS || "").split(" ").filter(Boolean)];
  let error = null;
  try { await main(argv, process.env); } catch (e) { error = String(e.message); }
  const outputs = existsSync(outFile) ? Object.fromEntries(readFileSync(outFile, "utf8").split("\n").filter(Boolean).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)])) : {};
  const tree = { ko: existsSync(join(root, `_chapters/catblog-${slug}.md`)), en: existsSync(join(root, `_chapters_en/catblog-${slug}.md`)) };
  console.log(`RESULT_JSON:${JSON.stringify({ calls, outputs, tree, error, created, exitCode: process.exitCode ?? 0 })}`);
}
