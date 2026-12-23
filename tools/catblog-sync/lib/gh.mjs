// catblog-sync/lib/gh.mjs — 최소 GitHub REST/GraphQL 클라이언트(의존성 없음). 토큰을 로그에 남기지 않는다.
import { appendFileSync } from "node:fs";
import { trustedLogin, isTrusted, trustedMarked, hasMarker } from "./trust.mjs";
import { defangMarkup, safeText } from "./util.mjs";

const API = "https://api.github.com";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// dryRun=true 이면 GET(과 GraphQL query)만 실행하고 나머지는 [dry-run] 로그만 남긴다(코드로 쓰기 차단).
// trusted: 마커 댓글·마커 이슈를 신뢰할 작성자 로그인(기본 저장소 소유자 = PAT 사용자, lib/trust.mjs).
export function ghClient({ token, repo, dryRun = false, trusted = trustedLogin(repo) }) {
  const [owner, name] = repo.split("/");
  const headers = (extra = {}) => ({ Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json", "User-Agent": "catblog-sync", ...extra });
  async function rest(method, path, body, extra) {
    if (dryRun && method !== "GET") { console.log(`[dry-run] ${method} ${path}`); return null; }
    // 멱등인 GET 만 일시 오류(5xx·429)에 재시도한다. 쓰기는 중복 위험이 있어 재시도하지 않는다.
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(`${API}${path}`, { method, headers: headers(extra), body: body === undefined ? undefined : JSON.stringify(body) });
      if (res.status === 204) return null;
      const text = await res.text();
      if (res.ok) return text ? JSON.parse(text) : null;
      if (method === "GET" && attempt < 2 && (res.status >= 500 || res.status === 429)) { await sleep(1000 * (attempt + 1)); continue; }
      const e = new Error(`${method} ${path} → ${res.status} ${text.slice(0, 200)}`);
      e.status = res.status;
      throw e;
    }
  }
  // strict=true 이면 maxPages 안에 다 읽지 못한 경우(끝 페이지 다음에 더 있음) 던진다 — 마커·예산 판단에 쓰는 목록이 스팸으로 잘려 틀린 결론을 내지 않고 판단을 보류하게 한다.
  async function paginate(path, maxPages = 10, { strict = false } = {}) {
    const out = [], sep = path.includes("?") ? "&" : "?";
    for (let page = 1; page <= maxPages; page++) {
      const rows = await rest("GET", `${path}${sep}per_page=100&page=${page}`);
      out.push(...rows);
      if (rows.length < 100) return out;
    }
    if (strict && (await rest("GET", `${path}${sep}per_page=100&page=${maxPages + 1}`)).length > 0) {
      const e = new Error(`${path.split("?")[0]}: ${maxPages * 100}건을 넘어 끝까지 읽지 못함(스팸 방어 — 판단 보류)`); e.code = "TRUNCATED"; throw e;
    }
    return out;
  }
  // 파일 원문(raw) 텍스트
  async function raw(path) {
    const res = await fetch(`${API}${path}`, { headers: headers({ Accept: "application/vnd.github.raw+json" }) });
    if (!res.ok) { const e = new Error(`GET ${path} → ${res.status}`); e.status = res.status; throw e; }
    return res.text();
  }
  async function graphql(query, variables = {}, extra = {}) {
    if (dryRun && /^\s*mutation/.test(query)) { console.log("[dry-run] graphql mutation"); return null; }
    const res = await fetch(`${API}/graphql`, { method: "POST", headers: headers(extra), body: JSON.stringify({ query, variables }) });
    const text = await res.text();
    let j = null;
    try { j = JSON.parse(text); } catch { /* 본문이 JSON 이 아니면 아래에서 오류 처리 */ }
    // HTTP 오류나 data 없는 응답을 성공으로 넘기지 않는다(예: 5xx·게이트웨이 오류 본문 — errors 키가 없다)
    if (!res.ok || !j || j.errors || j.data == null) throw new Error(`graphql: ${res.status} ${(j?.errors ? JSON.stringify(j.errors) : text).slice(0, 300)}`);
    return j.data;
  }
  return { owner, name, repo, base: `/repos/${owner}/${name}`, rest, paginate, raw, graphql, dryRun, trusted };
}

// 최근 N시간에 시작한 Copilot 세션 수 = 마커 이슈 생성(시도) + 봇의 `@copilot` 수정 요청 댓글. 두 호출처(감지·위임, 게시 봇)가 같은 예산을 본다.
// 신뢰 작성자(소유자 = PAT 사용자)가 쓴 이슈·댓글만 센다 — 공개 저장소라 타인이 마커 문자열로 예산을 소진시킬 수 있다. 목록이 잘리면(스팸) 던져서 판단을 보류한다.
export async function sessionsUsed(gh, hours = 24, login = gh.trusted) {
  const since = new Date(Date.now() - hours * 3600e3).toISOString();
  const issues = await gh.paginate(`${gh.base}/issues?labels=catblog-sync&state=all&since=${since}`, 3, { strict: true });
  const created = issues.filter((r) => !r.pull_request && isTrusted(r, login) && /catblog-sync:slug=/.test(r.body || "") && r.created_at >= since).length;
  let fixes;
  try { fixes = await ownFixRequests(gh, login, since); }
  catch (e) {
    console.warn(`::warning::신뢰 작성자 본인의 댓글 조회에 실패해 저장소 전체 댓글 목록으로 대신함: ${safeText(e.message, 160)}`);
    fixes = await repoFixRequests(gh, login, since);
  }
  return { issues: created, fixes, total: created + fixes };
}
const MARK_FIX = "<!-- catblog-fix-round -->";
// 수정 요청 댓글 수(1차): GraphQL User.issueComments 는 그 사용자 '본인'의 댓글만(전 저장소, 최근 수정 순) 돌려주므로 타인이 스팸으로 부풀리거나 목록을 잘리게 할 수 없다.
// 신뢰 작성자는 지정한 로그인과 저장소 소유자다(2차 경로가 `author_association === "OWNER"` 로 인정하는 범위와 같게) — PAT 사용자가 둘 중 누구여도 봇의 댓글을 빠뜨리지 않는다(빠뜨리면 예산을 적게 세 한도를 넘긴다).
// 이 저장소의 댓글 중 마커가 한 줄 전체인 것만 센다. 사용자 조회 실패·권한 문제·본인 댓글이 상한(maxPages×100)을 넘는 경우(조직 소유 저장소는 소유자가 사용자가 아니라 조회 실패)는 던지고, 호출처가 2차로 대신한다.
async function ownFixRequests(gh, login, since, maxPages = 10) {
  let total = 0;
  for (const who of new Set([login, gh.owner].map((s) => String(s).toLowerCase()))) total += await countOwnFixRequests(gh, who, since, maxPages);
  return total;
}
async function countOwnFixRequests(gh, who, since, maxPages) {
  const sinceMs = Date.parse(since), repo = String(gh.repo).toLowerCase();
  let after = null, count = 0;
  for (let page = 0; page < maxPages; page++) {
    const d = await gh.graphql(`query ($login: String!, $after: String) { user(login: $login) { issueComments(first: 100, after: $after, orderBy: {field: UPDATED_AT, direction: DESC}) { pageInfo { hasNextPage endCursor } nodes { createdAt updatedAt body repository { nameWithOwner } } } } }`, { login: who, after });
    const c = d.user?.issueComments;
    if (!c) throw new Error(`GraphQL 사용자 ${who} 를 찾지 못함 — CATBLOG_ISSUE_AUTHOR 가 PAT 사용자 로그인인지 확인`);
    for (const n of c.nodes) if (Date.parse(n.createdAt) >= sinceMs && String(n.repository?.nameWithOwner).toLowerCase() === repo && hasMarker(n.body, MARK_FIX)) count++;
    const last = c.nodes[c.nodes.length - 1];
    if (!c.pageInfo.hasNextPage || !last || Date.parse(last.updatedAt) < sinceMs) return count; // 최근 수정 순이라 이 페이지 끝이 창 밖이면 더 읽지 않는다
    after = c.pageInfo.endCursor;
  }
  const e = new Error(`${who} 의 최근 댓글이 ${maxPages * 100}건을 넘어 끝까지 읽지 못함`); e.code = "TRUNCATED"; throw e;
}
// 2차(이전 방식): 저장소 전체 댓글 목록. 누구나 댓글을 달 수 있어 24시간 500건이 넘으면 끝까지 읽지 못해 던진다(스팸 방어 — 판단 보류).
async function repoFixRequests(gh, login, since) {
  const comments = await gh.paginate(`${gh.base}/issues/comments?since=${since}`, 5, { strict: true });
  return trustedMarked(comments.filter((c) => c.created_at >= since), MARK_FIX, login).length;
}
// 병합 전 조건: 기본 브랜치의 최신 Pages 배포 실행이 completed/success 이고 진행 중인 실행이 없다(트리거 종류 무관 — 수동·롤백 배포 포함).
// 배포가 실패한 채로 다음 글을 병합하거나, 진행 중인 배포 앞에 병합이 쌓이는 것을 막는다.
export async function pagesGate(gh, { branch = "master", file = "jekyll-gh-pages.yml" } = {}) {
  const r = await gh.rest("GET", `${gh.base}/actions/workflows/${file}/runs?branch=${encodeURIComponent(branch)}&per_page=10`);
  const runs = [...(r?.workflow_runs || [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  if (!runs.length) return { ok: false, reason: "Pages 배포 실행 기록이 없음" };
  const active = runs.find((x) => x.status !== "completed");
  if (active) return { ok: false, reason: `Pages 배포가 진행 중(#${active.run_number}, ${active.status})`, runId: active.id };
  const latest = runs[0];
  // 실패·취소된 배포는 다시 일으키는 주체가 없어 병합이 계속 보류된다(의도된 fail-closed) — 사람이 배포를 다시 실행해 성공시키면 풀린다.
  if (latest.conclusion !== "success") return { ok: false, reason: `최신 Pages 배포가 ${latest.conclusion}(#${latest.run_number})`, runId: latest.id, hint: `복구: 원인을 확인한 뒤 gh workflow run ${file} --ref ${branch} 로 배포를 다시 실행해 성공하면 병합이 재개됩니다` };
  return { ok: true, latest };
}

// 상태 이슈(`CAT 블로그 자동 게시 현황 (bot)`, 라벨 catblog-status, 오너 담당자)에 한 줄씩 댓글로 알린다. dryRun 이면 쓰지 않는다.
// 같은 줄을 24시간 안에 이미 남겼다면 다시 남기지 않는다(실패가 반복되는 글의 알림이 주기마다 쌓이는 것을 막음). 중복 판정은 신뢰 작성자의 댓글만 본다
// (타인이 같은 줄을 먼저 달아 알림을 막을 수 없게). 상태 이슈도 신뢰 작성자가 만든 것만 쓴다.
// 줄에 PR·업스트림 유래 문자열이 섞일 수 있어 HTML 주석(마커 위조)·@멘션·`::`(워크플로 명령 형태)는 여기서도 무력화한다.
export async function notifyStatus(gh, lines) {
  if (!lines.length || gh.dryRun) return;
  const clean = lines.map((l) => defangMarkup(String(l)).replace(/@/g, "@\u200b").replace(/::/g, ": :"));
  const open = await gh.rest("GET", `${gh.base}/issues?labels=catblog-status&state=open&per_page=30`);
  let n = (open || []).find((i) => !i.pull_request && isTrusted(i, gh.trusted))?.number;
  if (!n) n = (await gh.rest("POST", `${gh.base}/issues`, { title: "CAT 블로그 자동 게시 현황 (bot)", body: "자동 게시 봇의 결과를 댓글로 남깁니다. 일시 중지: `gh variable set CATBLOG_AUTOPUBLISH --body off`", labels: ["catblog-status"], assignees: [gh.owner] }))?.number;
  if (!n) return;
  const since = new Date(Date.now() - 24 * 3600e3).toISOString();
  const recent = ((await gh.rest("GET", `${gh.base}/issues/${n}/comments?since=${since}&per_page=100`)) || []).filter((c) => isTrusted(c, gh.trusted)).map((c) => c.body || "").join("\n");
  const fresh = clean.filter((l) => !recent.includes(l));
  if (fresh.length) await gh.rest("POST", `${gh.base}/issues/${n}/comments`, { body: fresh.join("\n") });
}

// 파이프라인이 쓰는 라벨. 없으면 만든다(이미 있는 라벨은 건드리지 않는다 — 멱등). 라벨 쓰기 권한이 없으면 던지므로 호출처가 경고로 처리한다.
export const LABELS = [
  { name: "catblog-sync", color: "1d76db", description: "CAT 블로그 번역 위임 이슈·PR(자동 게시 봇)" },
  { name: "automated", color: "ededed", description: "자동 생성" },
  { name: "catblog-status", color: "5319e7", description: "자동 게시 봇 현황 이슈" },
  { name: "catblog-failed", color: "b60205", description: "자동 검증 실패로 닫힘" },
  { name: "hold", color: "fbca04", description: "자동 게시 보류 — 이 라벨이 붙은 PR·이슈는 봇이 건드리지 않음" },
];
export async function ensureLabels(gh, wanted = LABELS) {
  const have = new Set((await gh.paginate(`${gh.base}/labels`, 5)).map((l) => String(l.name).toLowerCase()));
  const created = [];
  for (const l of wanted) {
    if (have.has(l.name.toLowerCase())) continue;
    try { await gh.rest("POST", `${gh.base}/labels`, l); created.push(l.name); } catch (e) { if (e.status !== 422) throw e; } // 422 = 이미 있음(동시 실행) — 멱등
  }
  return created;
}
export const summary = (md) => {
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
};
