// tools/catblog-sync/test/mock-publish.mjs — publish.test.mjs 가 자식 프로세스로 실행하는 헬퍼(직접 실행 대상 아님).
// 가짜 GitHub API 로 publish.mjs 를 끝까지 돌리고, 발생한 호출 목록을 `CALLS_JSON:` 한 줄로 출력한다. MOCK_SCENARIO 가 없으면 아무것도 하지 않는다.
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const scenario = process.env.MOCK_SCENARIO;
if (scenario) {
  const root = mkdtempSync(join(tmpdir(), "catblog-mock-"));
  mkdirSync(join(root, "tools/catblog-sync/incoming"), { recursive: true });
  const slug = "demo-post", url = `https://microsoft.github.io/mcscatblog/posts/${slug}/`;
  writeFileSync(join(root, "tools/catblog-sync/incoming/_manifest.json"), JSON.stringify({ items: [{ slug, source_published: "2026-12-16", source_author: "someone", source_url: url, images: [] }] }));
  Object.assign(process.env, { CATBLOG_ROOT: root, GH_TOKEN: "x", GITHUB_REPOSITORY: "o/r", CATBLOG_SKIP_BUILD: "1" });
  if (process.env.FAKE_JEKYLL) { // 빌드 게이트를 켜고 가짜 Jekyll 로 연결(실제 tools/check-images.mjs 를 그대로 사용)
    delete process.env.CATBLOG_SKIP_BUILD;
    for (const d of ["_chapters", "_chapters_en", "tools"]) mkdirSync(join(root, d), { recursive: true });
    copyFileSync(fileURLToPath(new URL("../../check-images.mjs", import.meta.url)), join(root, "tools", "check-images.mjs"));
    process.env.CATBLOG_JEKYLL_CMD = JSON.stringify([process.execPath, fileURLToPath(new URL("./fake-jekyll.mjs", import.meta.url))]);
  }
  delete process.env.GITHUB_STEP_SUMMARY;

  // date 누락 + order 오류 → autofix 대상. reject 시나리오는 출처 링크 삭제 + <script> 삽입.
  const fm = (lang) => `---\nlayout: "chapter"\n${lang === "en" ? "lang: en\n" : ""}title: "T"\nshort_title: "S"\ndescription: "D"\norder: 31\ncategory: "catblog"\nsource_url: "${url}"\nsource_author: "someone"\nsource_published: "2026-12-16"\nsource_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"\ncanonical_url: "${url}"\n---\n`;
  let ko = fm("ko") + `\n<div class="info-box note" markdown="1">\n**원문 번역 게시물** — [원문](${url}) someone\n</div>\n\n## 소개\n\n${"이 글은 에이전트의 동작 방식을 한국어로 자세히 설명합니다. ".repeat(14)}\n`;
  const en = fm("en") + `\n<div class="info-box note" markdown="1">\n**Translated article** — [Original](${url}) by someone\n</div>\n\n## Intro\n\n${"This article explains in detail how the agent works in English. ".repeat(14)}\n`;
  if (scenario.startsWith("reject")) ko = ko.replaceAll(url, "https://x.example/") + "\n<script>alert(1)</script>\n";
  const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
  const files = [{ filename: `_chapters/catblog-${slug}.md`, status: "added", sha: "k1" }, { filename: `_chapters_en/catblog-${slug}.md`, status: "added", sha: "e1" }];
  if (scenario === "extra-file") files.push({ filename: "tools/catblog-sync/state.json", status: "modified", sha: "s1" });
  const calls = [];
  const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });
  globalThis.fetch = async (u, init = {}) => {
    const path = String(u).replace("https://api.github.com", ""), m = init.method || "GET";
    calls.push({ m, path: path.split("?")[0], body: init.body ? String(init.body).slice(0, 400) : undefined });
    if (path === "/graphql") return json({ data: { markPullRequestReadyForReview: { pullRequest: { isDraft: false } } } });
    if (m === "GET" && path === "/repos/o/r") return json({ default_branch: "master" });
    if (m === "GET" && path.startsWith("/repos/o/r/pulls?state=open")) return json([{ number: 12, draft: true, node_id: "PR_x", body: "- Fixes #7", labels: scenario === "hold" ? [{ name: "hold" }] : [], created_at: ago(scenario === "stuck" ? 8 : 2), updated_at: ago(scenario === "stuck" ? 7 : 1), base: { ref: "master" }, head: { sha: "sha0", ref: "copilot/demo", repo: { full_name: "o/r" } } }]);
    if (m === "GET" && path === "/repos/o/r/issues/7") return json({ number: 7, labels: [{ name: "catblog-sync" }], body: `<!-- catblog-sync:slug=${slug} -->` });
    if (m === "GET" && path.startsWith("/repos/o/r/issues/12/timeline")) return json(scenario === "stuck" ? [{ event: "copilot_work_started", created_at: ago(7) }] : [{ event: "copilot_work_started", created_at: ago(1.5) }, { event: "copilot_work_finished", created_at: ago(1.2) }]);
    if (m === "GET" && path.startsWith("/repos/o/r/issues/12/comments")) return json([]);
    if (m === "GET" && path.startsWith("/repos/o/r/pulls/12/files")) return json(files);
    if (m === "GET" && path.includes("/contents/_chapters_en/")) return new Response(en);
    if (m === "GET" && path.includes("/contents/_chapters/")) return new Response(ko);
    if (m === "PUT" && path.includes("/contents/")) return json({ commit: { sha: "newsha" } });
    if (m === "PUT" && path.endsWith("/pulls/12/merge")) return json({ merged: true });
    if (m === "DELETE") return new Response(null, { status: 204 });
    if (m === "GET" && path.startsWith("/repos/o/r/issues?labels=catblog-sync")) return json([]);
    if (m === "GET" && path.startsWith("/repos/o/r/issues?labels=catblog-status")) return json([{ number: 99 }]);
    if (m === "GET" && path.startsWith("/repos/o/r/issues/99/comments")) return json([]);
    if (m === "POST" || m === "PATCH") return json({ number: 1 });
    return json({ message: `unmocked ${m} ${path}` }, 404);
  };
  process.argv = [process.argv[0], join(fileURLToPath(new URL("../publish.mjs", import.meta.url))), ...(process.env.MOCK_ARGS || "").split(" ").filter(Boolean)];
  // publish.mjs 는 main 을 내보내지 않으므로 요약/중지 로그가 나온 뒤 후속 호출(디스패치·알림)이 끝날 시간을 잠깐 둔다.
  const done = new Promise((resolve) => {
    const log = console.log;
    console.log = (...a) => { log(...a); if (/### catblog publish|CATBLOG_AUTOPUBLISH=off|(PASS|FAIL) jekyll build/.test(a.join(" "))) setTimeout(resolve, 300); };
    setTimeout(resolve, 8000).unref(); // 안전 장치(정상 경로에서는 프로세스 종료를 막지 않는다)
  });
  await import("../publish.mjs");
  await done;
  console.log(`CALLS_JSON:${JSON.stringify(calls)}`);
}
