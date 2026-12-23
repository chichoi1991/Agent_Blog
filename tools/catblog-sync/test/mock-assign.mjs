// tools/catblog-sync/test/mock-assign.mjs — assign.test.mjs 가 자식 프로세스로 실행하는 헬퍼(직접 실행 대상 아님).
// 가짜 GitHub API(REST·GraphQL)와 임시 리포 루트로 assign-copilot.mjs 의 main() 을 실행하고 호출 목록을 `RESULT_JSON:` 한 줄로 낸다.
// 입력: MOCK_ARGV(공백 구분 인자) · MOCK_CONFIG(JSON):
//   items      manifest 항목 일부 필드({ slug, source_published?, force?, staged_at?, hold_reason? … })
//   published  ko/en 게시본이 이미 있는 slug 목록
//   issues     이미 있는 마커 이슈 [{ number, slug, state, ageH, user?, assoc? }] (user 생략 = 소유자 "o")
//   comments   { "<이슈 번호>": [{ body, user?, assoc?, ageH? }] } — 이슈별 댓글
//   recentFixes / strangerFixes  최근 24시간 봇·타인의 수정 요청 댓글 수 · flood  타인의 스팸 댓글 수(저장소 전체 댓글 목록 — 신뢰 작성자 본인의 댓글만 읽는 1차 경로에는 나타나지 않는다)
//   ownFlood  신뢰 작성자 본인이 다른 저장소에 남긴 최근 댓글 수(1차 경로의 상한·저장소 필터 확인용) · ownCommentsFail  본인 댓글 조회(GraphQL)를 실패시켜 2차(저장소 전체 목록)로 넘어가게 함
//   botFixes  CATBLOG_ISSUE_AUTHOR=bot 일 때 계정 `bot`(저장소 소유자 `o` 와 다른 신뢰 계정)이 남긴 최근 24시간 수정 요청 댓글 수 — 1차(로그인별 GraphQL)와 2차(저장소 전체 목록) 모두에 나타난다
//   repoLabels 저장소에 있는 라벨 · assignFail  Copilot 할당 mutation 을 실패시킴 · noBot  할당 가능한 액터에 copilot-swe-agent 가 없음
//   statusIssue  열린 상태 이슈가 있음(기본 true)
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const D = {
  items: [{ slug: "post-a" }], published: [], issues: [], comments: {}, recentFixes: 0, strangerFixes: 0, flood: 0, ownFlood: 0, botFixes: 0, ownCommentsFail: false, assignFail: false, noBot: false, statusIssue: true,
  repoLabels: ["catblog-sync", "automated", "catblog-status", "catblog-failed", "hold"],
};
const cfg = { ...D, ...(process.env.MOCK_CONFIG ? JSON.parse(process.env.MOCK_CONFIG) : {}) };
const root = mkdtempSync(join(tmpdir(), "catblog-assign-mock-")), sync = join(root, "tools/catblog-sync");
for (const d of [join(sync, "incoming"), join(root, "_chapters"), join(root, "_chapters_en")]) mkdirSync(d, { recursive: true });
const full = (it) => ({ title: `Title of ${it.slug}`, source_url: `https://microsoft.github.io/mcscatblog/posts/${it.slug}/`, source_author: "someone", source_published: "2026-12-16", images: [], status: "pending-translation", ...it });
writeFileSync(join(sync, "incoming/_manifest.json"), JSON.stringify({ items: cfg.items.map(full) }));
for (const s of cfg.published) { writeFileSync(join(root, `_chapters/catblog-${s}.md`), "---\n---\n"); writeFileSync(join(root, `_chapters_en/catblog-${s}.md`), "---\n---\n"); }
Object.assign(process.env, { CATBLOG_ROOT: root, GITHUB_REPOSITORY: "o/r", CATBLOG_ASSIGN_DELAY_MS: "0" });
if (process.env.MOCK_NO_TOKEN !== "1") process.env.GH_TOKEN = "x"; else delete process.env.GH_TOKEN;
delete process.env.GITHUB_TOKEN; delete process.env.GITHUB_STEP_SUMMARY;

const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const assocOf = (login) => (login === "o" ? "OWNER" : "NONE");
const userOf = (login) => ({ login, type: "User" });
const issueObj = (i) => { const login = i.user ?? "o"; return { number: i.number, user: userOf(login), author_association: i.assoc ?? assocOf(login), state: i.state, labels: [{ name: "catblog-sync" }], body: `<!-- catblog-sync:slug=${i.slug} -->`, created_at: ago(i.ageH ?? 30), updated_at: ago(i.ageH ?? 30), node_id: `I_${i.number}` }; };
const commentObj = (c, k) => { const login = c.user ?? "o"; return { id: 5000 + k, user: userOf(login), author_association: c.assoc ?? assocOf(login), body: c.body, created_at: ago(c.ageH ?? 1), updated_at: ago(c.ageH ?? 1) }; };
const repoComments = [
  ...Array.from({ length: cfg.recentFixes }, () => ({ body: "<!-- catblog-fix-round -->", ageH: 1 })),
  ...Array.from({ length: cfg.strangerFixes }, () => ({ body: "<!-- catblog-fix-round -->", ageH: 1, user: "mallory", assoc: "NONE" })),
  ...Array.from({ length: cfg.botFixes }, () => ({ body: "<!-- catblog-fix-round -->", ageH: 1, user: "bot", assoc: "NONE" })),
  ...Array.from({ length: cfg.flood }, (_, i) => ({ body: `spam ${i}`, ageH: 1 + i / 100000, user: "mallory", assoc: "NONE" })),
];
const calls = [], created = [], json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
let nextIssue = 500;

globalThis.fetch = async (u, init = {}) => {
  const url = new URL(String(u)), path = url.pathname, q = url.searchParams, m = init.method || "GET";
  const body = init.body ? String(init.body) : undefined;
  calls.push({ m, path, query: url.search.slice(1), body: body?.slice(0, 20000) });
  const page = (arr) => { const per = Number(q.get("per_page") || 30), pg = Number(q.get("page") || 1); return arr.slice((pg - 1) * per, pg * per); };
  if (path === "/graphql") {
    const query = JSON.parse(body).query;
    if (/issueComments/.test(query)) { // 신뢰 작성자 본인의 댓글(GraphQL User.issueComments) — 로그인별(o = 저장소 소유자, bot = 다른 신뢰 계정), 전 저장소, 최근 수정 순
      if (cfg.ownCommentsFail) return json({ errors: [{ message: "injected own-comments failure" }] });
      const vars = JSON.parse(body).variables || {}, after = Number(vars.after ?? 0), who = String(vars.login || "").toLowerCase();
      const mk = (h, repo) => ({ createdAt: ago(h), updatedAt: ago(h), body: "<!-- catblog-fix-round -->", repository: { nameWithOwner: repo } });
      const mine = who === "o" ? [...Array.from({ length: cfg.recentFixes }, () => mk(1, "o/r")), ...Array.from({ length: cfg.ownFlood }, (_, i) => mk(1.5 + i / 100000, "o/elsewhere"))]
        : who === "bot" ? Array.from({ length: cfg.botFixes }, () => mk(1, "o/r")) : null;
      if (!mine) return json({ errors: [{ type: "NOT_FOUND", message: `Could not resolve to a User with the login of '${who}'.` }], data: { user: null } });
      const own = mine.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return json({ data: { user: { issueComments: { pageInfo: { hasNextPage: after + 100 < own.length, endCursor: String(after + 100) }, nodes: own.slice(after, after + 100) } } } });
    }
    if (/suggestedActors/.test(query)) return json({ data: { repository: { suggestedActors: { nodes: cfg.noBot ? [] : [{ login: "copilot-swe-agent", id: "BOT_1", __typename: "Bot" }] } } } });
    if (/replaceActorsForAssignable/.test(query)) return cfg.assignFail ? json({ errors: [{ message: "injected assignment failure" }] }) : json({ data: { replaceActorsForAssignable: { assignable: { number: 1 } } } });
    if (/repository\(owner/.test(query)) return json({ data: { repository: { id: "R_1" } } });
    return json({ data: {} });
  }
  if (m === "GET") {
    if (path === "/repos/o/r/issues") {
      const state = q.get("state") || "open", since = q.get("since");
      if (q.get("labels") === "catblog-status") return json(page(cfg.statusIssue && state !== "closed" ? [{ number: 99, user: userOf("o"), author_association: "OWNER", labels: [{ name: "catblog-status" }], state: "open" }] : []));
      if (q.get("labels") === "catblog-sync") return json(page(cfg.issues.map(issueObj).filter((i) => (state === "all" || i.state === state) && (!since || i.updated_at >= since))));
      return json([]);
    }
    if (path === "/repos/o/r/issues/comments") { const since = q.get("since"); return json(page(repoComments.map(commentObj).filter((c) => !since || c.updated_at >= since))); }
    const mm = path.match(/^\/repos\/o\/r\/issues\/(\d+)\/comments$/);
    if (mm) { const since = q.get("since"); return json(page((cfg.comments[mm[1]] || []).map(commentObj).filter((c) => !since || c.updated_at >= since))); }
    if (path === "/repos/o/r/labels") return json(page(cfg.repoLabels.map((name) => ({ name }))));
  }
  if (m === "POST" && path === "/repos/o/r/labels") { created.push(JSON.parse(body).name); return json({ name: JSON.parse(body).name }, 201); }
  if (m === "POST" && path === "/repos/o/r/issues") { const n = nextIssue++; return json({ number: n, node_id: `I_${n}` }, 201); }
  if (m === "POST" || m === "PATCH") return json({ number: 1 });
  return json({ message: `unmocked ${m} ${path}` }, 404);
};

const { main } = await import("../assign-copilot.mjs");
let error = null;
try { await main((process.env.MOCK_ARGV || "").split(" ").filter(Boolean), process.env); } catch (e) { error = String(e.message); }
console.log(`RESULT_JSON:${JSON.stringify({ calls, created, error, exitCode: process.exitCode ?? 0 })}`);
