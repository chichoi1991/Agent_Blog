// tools/catblog-sync/test/rendercheck.test.mjs — 렌더 결과(빌드 산출 HTML) 불변식 검사 테스트. 합성 페이지로 실제 레이아웃의 마커(chapter-body·chapter-pagination·텍스트 컨테이너 클래스)를 흉내 낸다.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderIssues, checkChapterPage, checkListPage, chapterBody, textOnlyIssues, valueIssues } from "../lib/rendercheck.mjs";
import { checkSite } from "../check-render.mjs";

const page = ({ body = "<p>안전한 본문</p>", title = "T", desc = "D", meta = "Published 2026-12-16 · someone", sidebar = "S", extraHead = "" } = {}) => `<!DOCTYPE html>
<html><head><title>${title} | Site</title>${extraHead}</head><body>
<aside><nav><a class="sidebar-link" href="/Agent_Blog/chapters/x/"><span class="sidebar-label">${sidebar}</span></a></nav>
<script>const I18N = { close: "닫기" }; document.querySelectorAll('.chapter-body pre').forEach(function (p) { p.dataset.x = '<b>'; });</script></aside>
<main><div class="chapter-header"><h1 class="chapter-title">${title}</h1><p class="chapter-desc">${desc}</p><div class="chapter-postmeta">${meta}</div></div>
<div class="chapter-body">
${body}
</div>
<nav class="chapter-pagination"><span class="pagination-title">다음</span></nav></main></body></html>`;

test("정상 페이지(레이아웃의 인라인 스크립트 포함)는 위반 0", () => {
  assert.deepEqual(checkChapterPage(page({ body: '<h2 id="a">제목</h2><p>본문 <a href="https://ok.example">링크</a></p><figure class="screenshot"><img src="/Agent_Blog/assets/catblog/x/a.png" alt="x" loading="lazy" onerror="this.style.display=\'none\';this.parentNode.classList.add(\'pending\')"><figcaption>c</figcaption></figure><div class="highlight"><pre><code>if (a < b) { x() }</code></pre></div>' })), []);
});
test("본문 영역: 위험 요소·핸들러·URL·style 거부", () => {
  const bad = (body, expect) => { const r = checkChapterPage(page({ body })); assert.ok(r.some((m) => m.includes(expect)), `${body} → ${r.join(" | ")}`); };
  bad("<script>alert(1)</script>", "위험한 요소 <script>");
  bad('<img src="/x.png" onerror="alert(1)">', "이벤트 핸들러 onerror");
  bad('<p onclick="alert(1)">x</p>', "이벤트 핸들러 onclick");
  bad('<a href="javascript:alert(1)">x</a>', "URL 스킴");
  bad('<a href="java&#115;cript:alert(1)">x</a>', "URL 스킴");
  bad('<a href="data:text/html;base64,AAAA">x</a>', "URL 스킴");
  bad('<div style="position:fixed;top:0">x</div>', "style 거부");
  bad('<iframe src="https://ok.example"></iframe>', "위험한 요소 <iframe>");
  bad('<svg onload="alert(1)"></svg>', "위험한 요소 <svg>");
  bad('<form action="https://evil.example"><input></form>', "위험한 요소 <form>");
  bad('<a href="x" srcdoc="y">x</a>', "위험한 속성 srcdoc");
  bad("<!-- x -->", "HTML 주석");
  bad('<img src="/x.png" srcset="javascript:alert(1) 1x">', "srcset");
});
test("본문 영역: 컨테이너 탈출(균형이 깨진 닫는 태그)과 닫히지 않은 요소 거부", () => {
  assert.ok(checkChapterPage(page({ body: "<p>x</p></div></div><nav class=\"x\"></nav>" })).some((m) => m.includes("짝이 맞지 않음")));
  assert.ok(checkChapterPage(page({ body: "<div><p>x</p>" })).some((m) => m.includes("닫히지 않은")));
});
test("legacy 페이지는 <video> 를 허용하지만 신규 글은 거부", () => {
  const body = '<video controls src="https://microsoft.github.io/mcscatblog/assets/a.mp4"></video>';
  assert.deepEqual(checkChapterPage(page({ body }), { legacy: true }), []);
  assert.ok(checkChapterPage(page({ body })).some((m) => m.includes("<video>")));
});
test("텍스트 전용 컨테이너: 제목·사이드바 라벨·카드에 태그가 있으면 거부", () => {
  assert.ok(checkChapterPage(page({ title: 'T<img src=x onerror=alert(1)>' })).some((m) => m.includes("텍스트 전용 컨테이너(chapter-title)")));
  assert.ok(checkChapterPage(page({ sidebar: "S<script>alert(1)</script>" })).some((m) => m.includes("sidebar-label")));
  const card = '<h2 class="post-card-title">A<img src=x onerror=alert(1)></h2>';
  assert.ok(checkListPage(`<body>${card}</body>`).some((m) => m.includes("post-card-title")));
  assert.deepEqual(textOnlyIssues('<h2 class="post-card-title">A &amp; B &lt;ok&gt;</h2><p class="post-card-desc">D</p>'), []);
});
const expect = { title: "T", description: "D", author: "someone", date: "2026-12-16", shortTitle: "S", slug: "demo", lang: "ko" };
test("슬롯 값 일치: 값이 컨테이너를 일찍 닫는 주입(</p><script>)과 값 불일치를 거부", () => {
  assert.deepEqual(checkChapterPage(page(), { expect }), []);
  const bad = (p, expectMsg) => { const r = checkChapterPage(page(p), { expect: { ...expect, ...(p.exp || {}) } }); assert.ok(r.some((m) => m.includes(expectMsg)), `${JSON.stringify(p)} → ${r.join(" | ")}`); };
  bad({ desc: "D</p><script>alert(1)</script>", exp: { description: "D</p><script>alert(1)</script>" } }, "설명(chapter-desc)");
  bad({ meta: "Published 2026-12-16 · someone</div><b>y</b>", exp: { author: "someone</div><b>y</b>" } }, "게시 정보(chapter-postmeta)");
  bad({ title: "다른 제목" }, "제목(chapter-title) 내용이 front matter 값과 다름");
  bad({ meta: "Published 2026-12-16 · other" }, "게시 정보");
  const side = (label) => `<a href="/Agent_Blog/chapters/catblog-demo/">${label}</a>`;
  assert.deepEqual(valueIssues(side("S"), { shortTitle: "S", slug: "demo", lang: "ko" }), []);
  assert.deepEqual(valueIssues(side("3. S"), { shortTitle: "S", slug: "demo", lang: "ko" }), []);
  assert.ok(valueIssues(side("S</a><script>alert(1)</script>"), { shortTitle: "S</a><script>alert(1)</script>", slug: "demo", lang: "ko" }).length > 0);
  assert.ok(valueIssues(side("<b>S</b>"), { shortTitle: "S", slug: "demo", lang: "ko" }).some((m) => m.includes("사이드바 링크")));
  assert.deepEqual(valueIssues('<a class="lang-opt" href="/Agent_Blog/chapters/catblog-demo/">KO</a>', { shortTitle: "S", slug: "demo", lang: "ko" }), []);
  const card = (t, d, a) => `<a class="post-card-link" href="/Agent_Blog/chapters/catblog-demo/"><h2 class="post-card-title">${t}</h2><p class="post-card-desc">${d}</p><span class="post-card-author">· ${a}</span></a>`;
  assert.deepEqual(checkListPage(card("T", "D", "someone"), { expect }), []);
  assert.ok(checkListPage(card("T</h2><script>alert(1)</script>", "D", "someone"), { expect: { ...expect, title: "T</h2><script>alert(1)</script>" } }).length > 0);
  assert.ok(checkListPage(card("T", "D", "other"), { expect }).some((m) => m.includes("post-card-author")));
});
test("<title> 안의 '<' 와 목록 페이지 카드 이미지의 외부 URL 거부", () => {
  assert.ok(checkChapterPage(page({ title: "A</title><script>alert(1)</script>" })).length > 0);
  assert.ok(checkListPage('<div><img src="https://tracker.example/p.gif" alt=""></div>').some((m) => m.includes("외부 URL")));
  assert.deepEqual(checkListPage('<div><img src="/Agent_Blog/assets/catblog/x/a.png" alt=""></div>'), []);
});
test("renderIssues: raw text 요소의 내용은 태그로 읽지 않는다(레이아웃의 인라인 스크립트)", () => {
  assert.deepEqual(renderIssues("<p>a</p>"), []);
  assert.ok(renderIssues("<script>var a = '<img onerror=x>';</script>").some((m) => m.includes("<script>")));
});
test("chapterBody: 영역을 못 찾으면 null → 레이아웃이 바뀐 것으로 보고 실패", () => {
  assert.equal(chapterBody("<div class=\"other\"></div>"), null);
  assert.ok(checkChapterPage("<div class=\"other\"></div>").some((m) => m.includes("본문 영역")));
});

let site;
after(() => site && rmSync(site, { recursive: true, force: true }));
test("checkSite: 새 글 ko·en 페이지가 없으면 실패, 있으면 목록 페이지까지 검사", () => {
  site = mkdtempSync(join(tmpdir(), "catblog-site-"));
  assert.equal(checkSite({ site, slug: "demo" }).ok, false);
  for (const rel of ["chapters/catblog-demo", "en/chapters/catblog-demo"]) { mkdirSync(join(site, rel), { recursive: true }); writeFileSync(join(site, rel, "index.html"), page()); }
  mkdirSync(join(site, "catblog"), { recursive: true });
  writeFileSync(join(site, "index.html"), '<h2 class="post-card-title">A</h2>');
  writeFileSync(join(site, "catblog", "index.html"), '<h2 class="post-card-title">A<script>alert(1)</script></h2>');
  const r = checkSite({ site, slug: "demo" });
  assert.equal(r.ok, false);
  assert.deepEqual(r.checked, ["chapters/catblog-demo/index.html", "en/chapters/catblog-demo/index.html", "index.html", "catblog/index.html"]);
  assert.ok(r.issues.every((i) => i.page === "catblog/index.html"));
});
