// catblog-sync/lib/gh.mjs — 최소 GitHub REST/GraphQL 클라이언트(의존성 없음). 토큰을 로그에 남기지 않는다.
const API = "https://api.github.com";

export function ghClient({ token, repo, dryRun = false }) {
  const [owner, name] = repo.split("/");
  const headers = (extra = {}) => ({ Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json", "User-Agent": "catblog-sync", ...extra });
  async function rest(method, path, body, extra) {
    if (dryRun && method !== "GET") { console.log(`[dry-run] ${method} ${path}`); return null; }
    const res = await fetch(`${API}${path}`, { method, headers: headers(extra), body: body === undefined ? undefined : JSON.stringify(body) });
    if (res.status === 204) return null;
    const text = await res.text();
    if (!res.ok) { const e = new Error(`${method} ${path} → ${res.status} ${text.slice(0, 200)}`); e.status = res.status; throw e; }
    return text ? JSON.parse(text) : null;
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

export const summary = (md) => {
  if (process.env.GITHUB_STEP_SUMMARY) import("node:fs").then((fs) => fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n"));
};
