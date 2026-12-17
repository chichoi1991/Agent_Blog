// tools/catblog-sync/test/rendercheck.test.mjs — 렌더 결과(빌드 산출 HTML) 불변식 검사 테스트. 합성 페이지로 실제 레이아웃의 마커(chapter-body·chapter-pagination·텍스트 컨테이너 클래스)를 흉내 낸다.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderIssues, checkChapterPage, checkListPage, checkListPageScoped, chapterBody, chapterFrame, textOnlyIssues, valueIssues } from "../lib/rendercheck.mjs";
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

// ================= 허용목록 게이트(독립 방어선): 요소·class·id·위조 nav·이미지 경로·kramdown 산출물 =================
const issuesOf = (body, opts = {}) => checkChapterPage(page({ body }), opts);
const rejects = (body, expect, opts) => { const r = issuesOf(body, opts); assert.ok(r.some((m) => m.includes(expect)), `${body} → ${r.join(" | ") || "(위반 없음)"}`); };
const accepts = (body, opts) => assert.deepEqual(issuesOf(body, opts), [], body);

test("요소 허용목록: nav·알 수 없는 요소는 거부(legacy 는 알 수 없는 요소만 통과), 허용 요소는 통과", () => {
  rejects("<nav><a href=\"https://ok.example\">x</a></nav>", "허용되지 않은 요소 <nav>");
  rejects("<foo-bar>x</foo-bar>", "허용되지 않은 요소 <foo-bar>");
  rejects("<blink>x</blink>", "위험한 요소 <blink>");
  assert.deepEqual(issuesOf("<client-app>x</client-app>", { legacy: true }), []); // 게시본의 꺾쇠 플레이스홀더
  rejects('<client-app onclick="x()">x</client-app>', "이벤트 핸들러 onclick", { legacy: true });
  accepts("<details class=\"info-box\"><summary>s</summary><p>본문 <abbr title=\"x\">a</abbr> <del>d</del> <kbd>k</kbd></p></details><dl><dt>t</dt><dd>d</dd></dl>");
});
test("class 허용목록: UI 클래스(lightbox-overlay·open·site-header …)는 거부, 콘텐츠·kramdown·rouge 클래스는 통과", () => {
  rejects('<a class="lightbox-overlay open" href="https://evil.example/login">x</a>', 'class "lightbox-overlay" 는 허용되지 않음');
  rejects('<div class="mobile-overlay">x</div>', "mobile-overlay");
  rejects('<p class="site-header">x</p>', "site-header");
  rejects('<p class="open">x</p>', 'class "open"');
  accepts('<div class="info-box note"><p class="tip warning">x</p></div><figure class="screenshot"><img src="/Agent_Blog/assets/catblog/x/a.png" alt="a"></figure>');
  accepts('<div class="language-json highlighter-rouge"><div class="highlight"><pre class="highlight"><code><span class="s2">"a"</span><span class="p">:</span> <span class="mi">1</span></code></pre></div></div>');
});
test("id 규칙: 레이아웃 예약 id 는 어디서든 거부, 제목의 자동 id·각주 id 는 통과, 제목 밖 id 는 신규 거부·legacy 허용", () => {
  for (const id of ["toc", "toc-widget", "overlay", "sidebar", "search-results", "blog-search"]) rejects(`<h2 id="${id}">x</h2>`, "예약 id");
  rejects('<div id="overlay">x</div>', "예약 id", { legacy: true });
  accepts('<h2 id="소개">소개</h2><h3 id="step-1">a</h3>');
  accepts('<p>t<sup id="fnref:1" role="doc-noteref"><a href="#fn:1" class="footnote" rel="footnote">1</a></sup></p><div class="footnotes" role="doc-endnotes"><ol><li id="fn:1" role="doc-endnote"><p>n&nbsp;<a href="#fnref:1" class="reversefootnote" role="doc-backlink">&#8617;</a></p></li></ol></div>');
  rejects('<div id="x1">x</div>', "id 는 허용되지 않음");
  assert.deepEqual(issuesOf('<div id="publishing-comparison">x</div>', { legacy: true }), []);
  rejects('<p role="button">x</p>', "role", {});
});
test("위조 nav·컨테이너: 본문에 nav.chapter-pagination 또는 chapter-body 를 넣으면 위반이고, 그 뒤의 내용도 검사한다(마지막 nav 까지)", () => {
  const forged = '<p>ok</p><nav class="chapter-pagination"></nav><script>document.title="PWNED"</script>';
  const r = issuesOf(forged);
  assert.ok(r.some((m) => m.includes("chapter-pagination nav 가 2개")), r.join(" | "));
  assert.ok(r.some((m) => m.includes("위험한 요소 <script>")), "위조 nav 뒤의 script 도 검사 구간 안");
  assert.ok(issuesOf('<div class="chapter-body"><p>x</p></div>').some((m) => m.includes("chapter-body 컨테이너가 2개")));
  const frame = chapterFrame(page({ body: forged }));
  assert.equal(frame.navs.length, 2); assert.ok(chapterBody(page({ body: forged })).includes("<script>"));
  assert.ok(!chapterBody(page({ body: "<p>x</p>" })).includes("chapter-pagination"));
  // 속성값·주석 안의 글자는 컨테이너·nav 로 세지 않는다
  assert.equal(chapterFrame(page({ body: '<p title="&lt;nav class=chapter-pagination&gt;">x</p>' })).navs.length, 1);
});
test("이미지: 로컬 경로만 — slug 가 주어지면 /assets/catblog/<slug>/ 아래만 허용(외부·프로토콜 상대·다른 글의 에셋·상위 경로 거부)", () => {
  const img = (src) => `<figure class="screenshot"><img src="${src}" alt="a" loading="lazy"></figure>`;
  accepts(img("/Agent_Blog/assets/catblog/x/a.png"), { slug: "x" });
  for (const src of ["https://evil.example/a.png", "//evil.example/a.png", "/Agent_Blog/assets/catblog/other/a.png", "/Agent_Blog/assets/catblog/x/../y/a.png", "javascript:alert(1)", "data:image/svg+xml;base64,AAAA"]) {
    assert.ok(issuesOf(img(src), { slug: "x" }).length > 0, src);
  }
  assert.ok(issuesOf(img("https://evil.example/a.png")).some((m) => m.includes("로컬 경로만")));
});
test("kramdown 산출물: 작업 목록 체크박스·표 정렬 style·각주는 통과, 그 밖의 input·임의 style·on* 은 거부", () => {
  accepts('<ul class="task-list"><li class="task-list-item"><input type="checkbox" class="task-list-item-checkbox" disabled="disabled" />한 일</li><li class="task-list-item"><input type="checkbox" class="task-list-item-checkbox" disabled="disabled" checked="checked" />한 일</li></ul>');
  accepts('<table><thead><tr><th style="text-align: left">a</th><th style="text-align: center">b</th></tr></thead><tbody><tr><td style="text-align: left">1</td><td style="text-align: center">2</td></tr></tbody></table>');
  rejects('<input type="text" value="x" />', "작업 목록의 비활성 체크박스");
  rejects('<input type="checkbox" class="task-list-item-checkbox" />', "작업 목록의 비활성 체크박스");
  rejects('<td style="position:fixed;top:0">x</td>', "style 거부");
  rejects('<p style="text-align:left">x</p>', "허용되지 않은 속성 style"); // p 는 style 속성 자체가 허용 목록 밖
});
test("legacy <video>: src·poster 는 업스트림 에셋 호스트만, 신규는 요소 자체를 거부", () => {
  const video = (extra) => `<video controls="" muted="" playsinline="" src="https://microsoft.github.io/mcscatblog/assets/posts/a/b.mp4"${extra}></video>`;
  assert.deepEqual(issuesOf(video(' poster="https://microsoft.github.io/mcscatblog/assets/posts/a/p.jpg"'), { legacy: true }), []);
  rejects(video(' poster="https://evil.example/p.jpg"'), "<video poster> 는 https://microsoft.github.io/mcscatblog/assets/", { legacy: true });
  rejects('<video src="https://evil.example/a.mp4"></video>', "<video src>", { legacy: true });
  rejects(video(""), "<video>");
});

// ---- 목록 페이지: 이 글의 카드·링크 안 위반(new)과 기존 글 쪽 위반(other)을 나눈다 ----
const cardOf = (slug, title, extra = "") => `<a class="post-card-link" href="/Agent_Blog/chapters/catblog-${slug}/"><h2 class="post-card-title">${title}</h2><p class="post-card-desc">D</p><span class="post-card-author">· someone</span>${extra}</a>`;
test("목록 페이지 범위: 새 글 카드 안의 위반은 new, 다른 글 카드의 위반은 other", () => {
  const oldBroken = cardOf("old", "Old<img src=x onerror=alert(1)>"), fresh = cardOf("fresh", "Fresh");
  const onlyOld = checkListPageScoped(`<body>${oldBroken}${fresh}</body>`, { slug: "fresh" });
  assert.ok(onlyOld.length > 0 && onlyOld.every((x) => x.scope === "other"), JSON.stringify(onlyOld));
  const freshBroken = cardOf("fresh", "Fresh<img src=x onerror=alert(1)>");
  const mine = checkListPageScoped(`<body>${cardOf("old", "Old")}${freshBroken}</body>`, { slug: "fresh" });
  assert.ok(mine.length > 0 && mine.every((x) => x.scope === "new"), JSON.stringify(mine));
  assert.deepEqual(checkListPageScoped(`<body>${cardOf("old", "Old")}${fresh}</body>`, { slug: "fresh" }), []);
  const en = checkListPageScoped(`<body>${cardOf("old", "Old<b>x</b>").replace("/chapters/", "/en/chapters/")}</body>`, { slug: "fresh", lang: "en" });
  assert.ok(en.every((x) => x.scope === "other"));
});
test("checkSite: 기존 글 쪽 목록 위반은 kind other(게시 봇이 PR 을 탓하지 않음), 새 글 쪽은 kind 없음", () => {
  const dir = mkdtempSync(join(tmpdir(), "catblog-site2-"));
  try {
    for (const rel of ["chapters/catblog-demo", "en/chapters/catblog-demo"]) { mkdirSync(join(dir, rel), { recursive: true }); writeFileSync(join(dir, rel, "index.html"), page()); }
    writeFileSync(join(dir, "index.html"), `<body>${cardOf("old", "Old<script>alert(1)</script>")}${cardOf("demo", "T")}</body>`);
    const r = checkSite({ site: dir, slug: "demo" });
    assert.equal(r.ok, false); assert.ok(r.issues.length > 0 && r.issues.every((i) => i.kind === "other"), JSON.stringify(r.issues));
    writeFileSync(join(dir, "index.html"), `<body>${cardOf("old", "Old")}${cardOf("demo", "T<script>alert(1)</script>")}</body>`);
    const r2 = checkSite({ site: dir, slug: "demo" });
    assert.ok(r2.issues.length > 0 && r2.issues.every((i) => i.kind === undefined), JSON.stringify(r2.issues));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
