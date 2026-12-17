// catblog-sync/lib/gh.mjs — 최소 GitHub REST/GraphQL 클라이언트(의존성 없음). 토큰을 로그에 남기지 않는다.
import { appendFileSync } from "node:fs";

const API = "https://api.github.com";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// dryRun=true 이면 GET(과 GraphQL query)만 실행하고 나머지는 [dry-run] 로그만 남긴다(코드로 쓰기 차단).
export function ghClient({ token, repo, dryRun = false }) {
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
  async function paginate(path, maxPages = 10) {
    const out = [];
    for (let page = 1; page <= maxPages; page++) {
      const rows = await rest("GET", `${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`);
      out.push(...rows);
      if (rows.length < 100) break;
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
    const j = await res.json();
    if (j.errors) throw new Error(`graphql: ${JSON.stringify(j.errors).slice(0, 300)}`);
    return j.data;
  }
  return { owner, name, repo, base: `/repos/${owner}/${name}`, rest, paginate, raw, graphql, dryRun };
}

// 상태 이슈(`CAT 블로그 자동 게시 현황 (bot)`, 라벨 catblog-status, 오너 담당자)에 한 줄씩 댓글로 알린다. dryRun 이면 쓰지 않는다.
// 같은 줄을 24시간 안에 이미 남겼다면 다시 남기지 않는다(실패가 반복되는 글의 알림이 주기마다 쌓이는 것을 막음).
export async function notifyStatus(gh, lines) {
  if (!lines.length || gh.dryRun) return;
  const open = await gh.rest("GET", `${gh.base}/issues?labels=catblog-status&state=open&per_page=1`);
  let n = open?.[0]?.number;
  if (!n) n = (await gh.rest("POST", `${gh.base}/issues`, { title: "CAT 블로그 자동 게시 현황 (bot)", body: "자동 게시 봇의 결과를 댓글로 남깁니다. 일시 중지: `gh variable set CATBLOG_AUTOPUBLISH --body off`", labels: ["catblog-status"], assignees: [gh.owner] }))?.number;
  if (!n) return;
  const since = new Date(Date.now() - 24 * 3600e3).toISOString();
  const recent = ((await gh.rest("GET", `${gh.base}/issues/${n}/comments?since=${since}&per_page=100`)) || []).map((c) => c.body || "").join("\n");
  const fresh = lines.filter((l) => !recent.includes(l));
  if (fresh.length) await gh.rest("POST", `${gh.base}/issues/${n}/comments`, { body: fresh.join("\n") });
}

export const summary = (md) => {
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
};
