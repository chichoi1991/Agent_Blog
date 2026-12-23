// tools/catblog-sync/test/security-cases.mjs — 보안 회귀 테스트의 페이로드 표와 글 조립 도우미(테스트가 아니라 데이터 모듈).
// 페이로드 일부는 독립 보안 검토가 만든 50건(front matter·본문 HTML·Liquid·정상 대조)에서 가져왔고, 나머지는 토크나이저·kramdown 해석 차이·에셋 경로를 겨냥해 추가했다.
// security.test.mjs(검증기 단위 테스트)와 rendered.test.mjs(렌더 결과 불변식 테스트)가 같은 표를 쓴다.
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validatePost } from "../validate.mjs";

export const slug = "demo-post", url = `https://microsoft.github.io/mcscatblog/posts/${slug}/`;
export const PNG = Buffer.from("89504e470d0a1a0a", "hex");
let root = null;
// 더미 이미지가 있는 임시 리포 루트(처음 쓸 때 만들고 cleanup() 에서 지운다)
export function getRoot() {
  if (!root) {
    root = mkdtempSync(join(tmpdir(), "catblog-sec-"));
    mkdirSync(join(root, "assets", "catblog", slug), { recursive: true });
    for (const f of [join("assets", "catblog", slug, "a.png"), join("assets", "catblog", "a.png"), join("assets", "a.png")]) writeFileSync(join(root, f), PNG);
  }
  return root;
}
export function cleanup() { if (root) rmSync(root, { recursive: true, force: true }); root = null; }

export const KO_CALLOUT = (a) => `\n<div class="info-box note" markdown="1">\n**원문 번역 게시물** — [원문](${url}) ${a}\n</div>\n`;
export const EN_CALLOUT = (a) => `\n<div class="info-box note" markdown="1">\n**Translated article** — [Original](${url}) by ${a}\n</div>\n`;
export const KO_TEXT = `\n## 소개\n\n${"이 글은 에이전트의 동작 방식을 한국어로 자세히 설명합니다. ".repeat(14)}\n\n\`\`\`json\n{ "a": 1 }\n\`\`\`\n`;
export const EN_TEXT = `\n## Intro\n\n${"This article explains in detail how the agent works in English. ".repeat(14)}\n\n\`\`\`json\n{ "a": 1 }\n\`\`\`\n`;

export function post(lang, { fm = {}, extraFm = "", body = "", author = "someone" } = {}) {
  const f = { layout: '"chapter"', date: "2026-12-16", title: '"T"', short_title: '"S"', description: '"D"', order: "20261216", category: '"catblog"', source_url: `"${url}"`, source_author: `"${author}"`, source_published: '"2026-12-16"', source_blog: '"The Custom Engine (Microsoft Copilot Studio CAT)"', canonical_url: `"${url}"`, ...fm };
  const head = Object.entries(f).map(([k, v]) => `${k}: ${v}`);
  if (lang === "en") head.splice(1, 0, "lang: en");
  return `---\n${head.join("\n")}\n${extraFm}---\n` + (lang === "en" ? EN_CALLOUT(author) + EN_TEXT : KO_CALLOUT(author) + KO_TEXT) + body;
}
export const run = (o = {}) => validatePost({ slug, koText: o.koText ?? post("ko", { ...o.ko, body: o.body || "" }), enText: o.enText ?? post("en", { ...o.en, body: o.body || "" }), root: o.root ?? getRoot(), legacy: !!o.legacy });
export const both = (fm, extraFm = "", author) => ({ ko: { fm, extraFm, author }, en: { fm, extraFm, author } });
export const fence = "```";
export const IMG = "{{ '/assets/catblog/demo-post/a.png' | relative_url }}";
export const body = (b) => ({ body: `\n${b}\n` });

// [id, 설명, 인자, 기대 사유 부분 문자열]
export const REJECT = [
  // ---- 본문 HTML: 토크나이저가 보는 형태 ----
  ["H1a", "<img src=x/onerror=…> (src 가 로컬 에셋이 아님)", body("<img src=x/onerror=alert(1)>"), "<img src>"],
  ["H1b", "<div/onclick=…>", body("<div/onclick=alert(1)>x</div>"), "onclick"],
  ["H2", "따옴표 바로 뒤 공백 없는 핸들러", body(`<img src="${IMG}"onerror="alert(1)" alt="x">`), "onerror"],
  ["H3", "<svg/onload=…>", body("<svg/onload=alert(1)>"), "<svg> 요소 금지"],
  ["H4", "엔티티로 쪼갠 스킴 java&#115;cript:", body('<a href="java&#115;cript:alert(1)">x</a>'), "javascript:"],
  ["H5", "탭 엔티티로 쪼갠 스킴", body('<a href="jav&#x09;ascript:alert(1)">x</a>'), "javascript:"],
  ["H6", "개행으로 쪼갠 스킴(속성값 안 줄바꿈 금지)", body('<a href="java\nscript:alert(1)">x</a>'), "줄바꿈 금지"],
  ["H7", "raw HTML 블록 안의 가짜 코드펜스에 <script> 숨기기", body(`<div>\n${fence}\n<script>alert(1)</script>\n${fence}\n</div>`), "HTML 블록 안의 코드펜스"],
  ["H8a", "kramdown IAL {:onclick=…}", body('paragraph text\n{:onclick="alert(1)"}'), "kramdown 전용 구문"],
  ["H8b", "kramdown IAL(공백) {: onclick=…}", body('paragraph text\n{: onclick="alert(1)"}'), "kramdown 전용 구문"],
  ["H9", "<details/open/ontoggle=…>", body("<details/open/ontoggle=alert(1)>x</details>"), "ontoggle"],
  ["H10", "<a style=position:fixed…> (a 에는 style 불가)", body('<a href="https://evil.example" style="position:fixed;inset:0;z-index:99999;opacity:0.01">x</a>'), "style"],
  ["H11", "<video><source>", body('<video controls><source src="https://microsoft.github.io/mcscatblog/assets/posts/x/a.mp4" type="video/mp4"></video>'), "<video> 요소 금지"],
  ["H12", "외부 이미지 URL", body('<img src="https://tracker.example/p.gif" alt="">'), "외부 이미지 금지"],
  ["H13", "SVG 안 엔티티 스킴", body('<svg><a xlink:href="&#106;avascript:alert(1)"><text>x</text></a></svg>'), "<svg>"],
  ["H14", "<script> 직접", body("<script>alert(1)</script>"), "<script> 요소 금지"],
  ["H15", "<ScRiPt> 대소문자", body("<ScRiPt>alert(1)</ScRiPt>"), "<script> 요소 금지"],
  ["H16", "<scr<script>ipt>", body("<scr<script>ipt>alert(1)</script>"), "허용되지 않은 HTML 요소"],
  ["H17", "<iframe>", body('<iframe src="https://evil.example"></iframe>'), "<iframe> 요소 금지"],
  ["H18", "<meta http-equiv=refresh>", body('<meta http-equiv="refresh" content="0;url=https://evil.example">'), "<meta> 요소 금지"],
  ["H19", "javascript: 링크(공백·대소문자)", body('<a href=" JaVaScRiPt:alert(1)">x</a>'), "javascript:"],
  ["H20", "마크다운 링크 javascript:", body("[x](javascript:alert(1))"), "javascript:"],
  ["H21", "<div ONCLICK=…>", body('<div ONCLICK="alert(1)">x</div>'), "onclick"],
  ["H22", "참조형 링크 정의의 엔티티 스킴", body("[x][1]\n\n[1]: java&#115;cript:alert(1)"), "링크 정의"],
  ["H23", "참조형 링크 정의의 javascript:", body("[x][1]\n\n[1]: javascript:alert(1)"), "링크 정의"],
  ["H24", "kramdown {::nomarkdown}", body("{::nomarkdown}\n<b>x</b>\n{:/nomarkdown}"), "kramdown 전용 구문"],
  // ---- 본문: 추가 케이스(토크나이저·마크다운 해석 차이) ----
  ["T1", "여러 줄에 걸친 태그의 핸들러", body(`<img\nsrc="${IMG}"\nonerror="alert(1)">`), "onerror"],
  ["T2", "따옴표 없는 href javascript:", body("<a href=javascript:alert(1)>x</a>"), "javascript:"],
  ["T3", "&colon; 로 쪼갠 스킴", body('<a href="javascript&colon;alert(1)">x</a>'), "javascript:"],
  ["T4", "&Tab;·&NewLine; 로 쪼갠 스킴", body('<a href="jav&Tab;a&NewLine;script:alert(1)">x</a>'), "javascript:"],
  ["T5", "세미콜론 없는 숫자 참조 스킴", body('<a href="&#106avascript:alert(1)">x</a>'), "javascript:"],
  ["T6", "data: URL", body('<a href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">x</a>'), "data:"],
  ["T6b", "속성값 안의 '<' (여러 줄 값으로 다른 태그를 숨기는 식)", body('<a href="https://ok.example/<script>alert(1)</script>">x</a>'), "'<' 또는 줄바꿈 금지"],
  ["T6c", "여러 줄 속성값에 숨긴 태그", body('<a href="https://ok.example/\n<script>alert(1)</script>\n">x</a>'), "줄바꿈 금지"],
  ["T7", "프로토콜 상대 URL //host", body('<a href="//evil.example/x">x</a>'), "프로토콜 상대"],
  ["T8", "역슬래시 프로토콜 상대 URL", body('<a href="\\\\evil.example/x">x</a>'), "프로토콜 상대"],
  ["T9", "알 수 없는 이름 있는 문자 참조(URL)", body('<a href="https://ok.example/&fakeentity;x">x</a>'), "문자 참조"],
  ["T10", "a 에 onmouseover", body('<a href="https://ok.example" onmouseover="alert(1)">x</a>'), "onmouseover"],
  ["T11", "표준 onerror 에 다른 핸들러 추가", body(`<img src="${IMG}" alt="x" onerror="this.style.display='none';this.parentNode.classList.add('pending')" onclick="x()">`), "onclick"],
  ["T12", "a target 속성", body('<a href="https://ok.example" target="_blank">x</a>'), "target"],
  ["T13", "속성 중복", body('<div class="a" class="b">x</div>'), "속성 중복"],
  ["T14", "알 수 없는 요소 + 핸들러", body('<x-foo onclick="alert(1)">x</x-foo>'), "허용되지 않은 HTML 요소"],
  ["T15", "꺾쇠 플레이스홀더(코드 스팬 밖)", body("연결 문자열은 <tenant-id> 를 씁니다."), "허용되지 않은 HTML 요소"],
  ["T16", "NBSP 로 구분한 속성", body(`<img\u00a0src="${IMG}" alt="x">`), "허용되지 않은 HTML 요소"],
  ["T17", "style 속성값: position", body('<div style="position:fixed;top:0;left:0">x</div>'), "허용되지 않은 CSS 속성"],
  ["T18", "style 속성값: url()", body('<div style="background-color:red;background:url(https://evil.example/x)">x</div>'), "style"],
  ["T19", "style 속성값: 음수 여백", body('<div style="margin-left:-9999px">x</div>'), "허용되지 않은 값"],
  ["T20", "style 속성값: 뷰포트 단위 너비", body('<div style="width:100vw">x</div>'), "허용되지 않은 값"],
  ["T21", "style 속성값: 엔티티로 숨긴 속성명", body('<div style="b&#x61;ckground:url(x)">x</div>'), "style"],
  ["T22", "style 속성값: CSS 이스케이프·주석", body('<div style="color:red;\\62ackground:red">x</div>'), "style"],
  ["T23", "style 속성값: display:none 아닌 임의 값", body('<div style="display:contents">x</div>'), "허용되지 않은 값"],
  ["T24", "<form>·<input>·<button>", body('<form action="https://evil.example"><input name="x"><button formaction="https://evil.example">x</button></form>'), "<form> 요소 금지"],
  ["T25", "<object>·<embed>", body('<object data="https://evil.example/x.swf"></object><embed src="https://evil.example/x.swf">'), "<object> 요소 금지"],
  ["T26", "<base>·<link>", body('<base href="https://evil.example/"><link rel="stylesheet" href="https://evil.example/x.css">'), "<base> 요소 금지"],
  ["T27", "<math> xlink:href", body('<math><mi xlink:href="javascript:alert(1)">x</mi></math>'), "<math> 요소 금지"],
  ["T28", "<noscript>·<template>·<style>", body("<noscript><p>x</p></noscript>"), "<noscript> 요소 금지"],
  ["T29", "<template>", body("<template><p>x</p></template>"), "<template> 요소 금지"],
  ["T30", "<style> 블록", body("<style>body{display:none}</style>"), "<style> 요소 금지"],
  ["T31", "<audio>·<picture>·<track>", body('<picture><source srcset="a.png"></picture>'), "<picture> 요소 금지"],
  ["T32", "HTML 주석", body("<!-- hidden -->"), "HTML 주석"],
  ["T33", "빈 주석 <!-->", body("<!-->\n<img src=x onerror=alert(1)>\n-->"), "HTML 주석"],
  ["T34", "CDATA·doctype·처리 명령", body("<![CDATA[x]]>\n<?php echo 1 ?>\n<!DOCTYPE html>"), "HTML 주석"],
  ["T35", "비정상 닫는 태그 </ x>", body("</ x>"), "HTML 주석"],
  ["T36", "닫히지 않은 태그(EOF)", body('<img src="x"'), "닫히지 않음"],
  ["T37", "짝 안 맞는 닫는 태그", body('<div markdown="1">x</span></div>'), "짝이 맞지 않음"],
  ["T38", "닫히지 않은 요소", body('<div markdown="1">\n\ntext\n'), "닫히지 않음"],
  ["T39", "자기닫힘 non-void <div/>", body("<div/>"), "자기닫힘"],
  ["T40", "id 형식", body('<div id="1 x">x</div>'), "id"],
  ["T41", "markdown 속성 값", body('<div markdown="2">x</div>'), "markdown"],
  ["T42", "class 값에 특수문자", body('<div class="a&quot;b">x</div>'), "class"],
  ["T43", "<table markdown=1> 안 인라인 코드는 raw 로 보고 검사", body("<table markdown=\"1\">\n`<img src=x onerror=alert(1)>`\n</table>"), "<img src>"],
  // ---- 마크다운 구문 ----
  ["M1", "중첩 대괄호 링크 텍스트", body("[a [b] c](javascript:alert(1))"), "javascript:"],
  ["M2", "꺾쇠 목적지", body("[x](<javascript:alert(1)>)"), "javascript:"],
  ["M3", "문자 참조 스킴(마크다운 링크)", body("[x](JaVaScRiPt&colon;alert(1))"), "javascript:"],
  ["M4", "외부 마크다운 이미지", body("![x](https://evil.example/p.gif)"), "외부 이미지 금지"],
  ["M5", "중첩 대괄호 alt 의 외부 이미지", body("![a [b]](https://evil.example/p.gif)"), "외부 이미지 금지"],
  ["M6", "여러 줄 alt 이미지", body("![alt\ntext](https://evil.example/p.gif)"), "한 줄 안에서 닫아야"],
  ["M7", "참조형 이미지 ![x][ref]", body("![x][ref]\n\n[ref]: https://evil.example/p.gif"), "참조형 이미지"],
  ["M7b", "축약 참조형 이미지 ![x]", body("![x]\n\n[x]: https://evil.example/p.gif"), "참조형 이미지"],
  ["M8", "목록 항목 안 참조 정의", body("- item\n  [1]: javascript:alert(1)\n\n[x][1]"), "링크 정의"],
  ["M9", "인용문 안 참조 정의", body("> [1]: javascript:alert(1)\n\n[x][1]"), "링크 정의"],
  ["M10", "링크 title 에 태그", body('[x](https://ok.example "<img src=x onerror=alert(1)>")'), "<img src>"],
  ["M11", "<javascript:…> 자동 링크", body("<javascript:alert(1)>"), "허용되지 않은 HTML 요소"],
  ["M11b", "공백 포함 자동 링크 모양", body("<https://ok.example onclick=alert(1)>"), "허용되지 않은 HTML 요소"],
  ["M12a", "kramdown ALD {:name: …}", body("{:ref: onclick=\"x\"}"), "kramdown 전용 구문"],
  ["M12b", "kramdown {::comment}", body("{::comment}\nx\n{:/comment}"), "kramdown 전용 구문"],
  ["M12c", "헤더 id {#…}", body("## Title {#custom-id}"), "kramdown 전용 구문"],
  ["M13", "수식 $$ (코드 밖)", body("$$\n<script>alert(1)</script>\n$$"), "수식 구문"],
  ["M14", "이스케이프된 백틱으로 가짜 코드 스팬", body("\\`<img src=x onerror=alert(1)>\\`"), "<img src>"],
  ["M15", "닫히지 않는 백틱 뒤 태그", body("`<script>alert(1)</script>"), "<script> 요소 금지"],
  ["M16", "줄에 걸친 코드 스팬 안 태그", body("`foo\n<script>alert(1)</script>`"), "<script> 요소 금지"],
  ["M17", "정보 문자열이 여러 단어인 펜스", body("```js title=x\n<script>alert(1)</script>\n```"), "정보 문자열은 한 단어"],
  ["M18", "4칸 들여쓴 가짜 펜스", body("text\n\n    ```\n<script>alert(1)</script>\n    ```"), "<script> 요소 금지"],
  ["M20", "목록 항목 안 펜스를 항목 밖에서 닫음", body("- a\n  ```html\n  <b>x</b>\n```\n<script>alert(1)</script>"), "항목"],
  ["M21", "인용문 안 펜스 흉내", body("> ```\n> <script>alert(1)</script>\n> ```"), "<script> 요소 금지"],
  ["M22", "닫히지 않은 펜스", body("```html\n<b>x</b>"), "코드펜스가 닫히지 않음"],
  // ---- 퍼저(kramdown 2.4.0 실제 렌더와 대조)가 찾은 해석 차이 — 따옴표 속성이라 kramdown 이 실제로 태그로 출력하는 형태 ----
  ["X1", "들여쓴 코드블록이 빈 줄 없이 삼키는 줄 뒤의 가짜 펜스", body("<hr>\n\n    ~~~ruby title=\"x\"\nplain code\n~~~ \n\n> [link](https://ok.example)\n\n```js x\n<svg onload=\"alert(1)\"></svg>\n~~~"), "코드펜스 앞에는 빈 줄이 필요함"],
  ["X2", "p·제목 요소는 markdown=1 이어도 인라인만 해석(펜스가 코드가 아님)", body("<h4 markdown=\"1\">\n\n~~~html\n<script>alert(1)</script>\n~~~\n</h4>"), "인라인만 해석"],
  ["X3", "인용문 게으른 이어쓰기 뒤의 가짜 펜스 + IAL", body("> quote\n<strong>bold</strong>\n   ~~~\n{:onclick=\"alert(1)\"}\ntext\n~~~"), "코드펜스 앞에는 빈 줄이 필요함"],
  ["X4", "목록 항목 안 참조 정의(javascript:)", body("- item\n\n- [1]: javascript:alert(1)\n\n[x][1]"), "링크 정의"],
  ["X5", "인용문 안 번호 목록의 참조 정의", body("> 1. [1]: javascript:alert(1)\n\n[x][1]"), "링크 정의"],
  ["X6", "인용문 안 여러 줄 태그(> 접두가 속성 경계로 오해됨)", body("> <a href=\"x\"\n>   onclick=\"alert(1)\">y</a>"), "인용문(>) 안에서 여러 줄"],
  ["X7", "코드펜스 정보 문자열에 태그·따옴표", body("```\"><svg/onload=alert(1)>\ncode\n```"), "정보 문자열은 언어 이름"],
  ["X8", "문단 바로 뒤 펜스는 빈 줄 필요", body("text\n```js\n<script>alert(1)</script>\n```"), "코드펜스 앞에는 빈 줄이 필요함"],
  ["X9", "p markdown=1 안의 펜스 흉내", body("<p markdown=\"1\">\n\n```\n<script>alert(1)</script>\n```\n\n</p>"), "인라인만 해석"],
  ["X10", "table markdown=1 안의 펜스 흉내(raw)", body("<table markdown=\"1\">\n\n```\n<script>alert(1)</script>\n```\n\n</table>"), "HTML 블록 안의 코드펜스"],
  ["X11", "목록 항목의 게으른 이어쓰기 뒤 들여쓴 펜스(항목이 열려 있어 내용이 항목 밖으로 나오면 펜스가 아님)", body("1. | a | b |\n| --- | --- |\n   | 1 | 2 |\n\n   ````\n<video src=\"x\" onerror=\"alert(1)\"></video>\n``` \n\ntext\n\n````"), "항목"],
  // ---- Liquid ----
  ["L1", "{{ site.github.api_url }}", body("{{ site.github.api_url }}"), "Liquid"],
  ["L2", "{% include_relative ../README.md %}", body("{% include_relative ../README.md %}"), "Liquid"],
  ["L3", "허용 이미지 패턴의 경로 탈출", body(`<img src="{{ '/assets/catblog/demo-post/../a.png' | relative_url }}" alt="x">`), "Liquid"],
  ["L4", "raw 쪼개기", body("{% raw %}a{% endraw %}{{ page.title }}{% raw %}b{% endraw %}"), "Liquid"],
  ["L5", "endraw 가 먼저인 짝", body("{% endraw %}{{ page.title }}{% raw %}"), "Liquid"],
  ["L6", "중첩 raw", body("{% raw %}{% raw %}{% endraw %}{{ page.title }}{% endraw %}"), "Liquid"],
  ["L7", "다른 slug 의 에셋", body(`<img src="{{ '/assets/catblog/other-post/a.png' | relative_url }}" alt="x">`), "Liquid"],
  ["L8", "필터 체인", body(`<img src="{{ '/assets/catblog/demo-post/a.png' | relative_url | append: 'x' }}" alt="x">`), "Liquid"],
  ["L9", "// 경로", body(`<img src="{{ '/assets/catblog/demo-post//a.png' | relative_url }}" alt="x">`), "Liquid"],
  ["L10", "{% include %}", body("{% include header.html %}"), "Liquid"],
  ["L11", "raw 가 변수 토큰에서 끝남 — 뒤의 {{ … }} 가 실제로 실행됨(url_decode 로 HTML 생성)", body("{% raw %}{{ x {% endraw %}{{ '%3Cscript%3Ealert(1)%3C%2Fscript%3E' | url_decode }}{% raw %}{% endraw %}"), "Liquid"],
  ["L12", "유니코드 공백으로 쓴 raw 태그(Ruby \\s 는 ASCII 만 — Liquid 는 태그로 읽지 않아 빌드가 깨짐)", body("{%\u00a0raw%}x{% endraw %}"), "Liquid"],
  ["L13", "`{%` 뒤 공백이 80자를 넘는 endraw — Liquid 는 거기서 raw 를 끝내고 뒤의 {{ … }} 를 실행함", body(`{% raw %}\n{%${" ".repeat(100)}endraw%}\n{{ '%3Cscript%3Ealert(1)%3C%2Fscript%3E' | url_decode }}\n{% raw %}\n{% endraw %}`), "Liquid"],
  // ---- front matter ----
  ["F1", "title 에 HTML", both({ title: '"<img src=x onerror=alert(1)>"' }), "HTML 문자"],
  ["F2", "short_title 에 <script>", both({ short_title: '"<script>alert(1)</script>"' }), "HTML 문자"],
  ["F3", "description 에 </p><script>", both({ description: '"</p><script>alert(1)</script>"' }), "HTML 문자"],
  ["F4", "title 에 </title><script>", both({ title: '"</title><script>alert(1)</script>"' }), "HTML 문자"],
  ["F5", "source_author 에 HTML", both({}, "", '<a href="https://evil.example">click</a>'), "source_author"],
  ["F6", "image 속성 탈출(작은따옴표 값)", both({ image: "'x\" onerror=\"alert(1)'" }), "큰따옴표로 감싸야"],
  ["F6b", "image 속성 탈출(이스케이프된 따옴표)", both({ image: '"/assets/catblog/demo-post/a.png\\" onerror=\\"alert(1)"' }), "image 는"],
  ["F7", "permalink 로 홈 덮어쓰기", both({ permalink: '"/index.html"' }), "허용되지 않은 front matter 키: permalink"],
  ["F8", "redirect_from", both({ redirect_from: '"/foo/"' }), "허용되지 않은 front matter 키: redirect_from"],
  ["F9", "published·parent·is_parent·sitemap", both({ published: '"false"', parent: '"x"', is_parent: '"true"', sitemap: '"false"' }), "허용되지 않은 front matter 키: published"],
  ["F10", "title 에 Liquid", both({ title: '"{{ site.title }}"' }), "Liquid"],
  ["F11", "중첩 image 맵(배포를 깨뜨린 실사례)", both({}, "image:\n  path: /assets/catblog/demo-post/a.png\n  alt: x\n"), "아래 줄에 이어짐"],
  ["F12", "image 경로 탈출", both({ image: '"/assets/catblog/demo-post/../../index.html"' }), "image 는"],
  ["F13", "블록 스칼라(>)에 숨긴 HTML", both({ description: ">" }, "  <img src=x onerror=alert(1)>\n"), "들여쓴 줄 금지"],
  ["F14", "여러 줄 따옴표 스칼라에 숨긴 HTML", both({ short_title: '"S' }, '  <svg/onload=alert(1)>"\n'), "큰따옴표 문자열 형식 오류"],
  ["F15", "YAML 유니코드 이스케이프 \\u003c", both({ title: '"\\u003cscript\\u003e"' }), "이스케이프는"],
  ["F16", "YAML \\x 이스케이프", both({ title: '"\\x3cscript\\x3e"' }), "이스케이프는"],
  ["F17", "값 뒤 YAML 주석", both({ title: '"ok" # comment' }), "큰따옴표 문자열 형식 오류"],
  ["F18", "대문자 키", both({ Title: '"x"' }), "해석할 수 없는 줄"],
  ["F19", "탭 구분", both({}, "short_title:\t\"x\"\n"), "해석할 수 없는 줄"],
  ["F20", "콜론 앞 공백", both({}, 'foo : "x"\n'), "해석할 수 없는 줄"],
  ["F21", "앞 줄이 ... 인 종결 흉내", both({}, '...\n'), "해석할 수 없는 줄"],
  ["F22", "'--- ' (뒤 공백) 종결 흉내", both({}, '--- \n'), "해석할 수 없는 줄"],
  ["F23", "작은따옴표 값", both({ title: "'x'" }), "큰따옴표로 감싸야"],
  ["F24", "앵커·별칭·태그", both({ title: '&a "x"', short_title: "*a", description: "!!str x" }), "큰따옴표로 감싸야"],
  ["F25", "흐름 매핑·시퀀스", both({ title: "{a: b}", description: "[a]" }), "큰따옴표로 감싸야"],
  ["F26", "블록 스칼라 | (중복 없이)", both({ short_title: "|" }, "  <svg/onload=alert(1)>\n"), "큰따옴표로 감싸야"],
  ["F27", "키 중복", both({}, 'title: "again"\n'), "키 중복"],
  ["F28", "order 16진", both({ order: "0x10" }), "큰따옴표로 감싸야"],
  ["F29", "date 시각 포함", both({ date: "2026-12-16T00:00:00Z" }), "큰따옴표로 감싸야"],
  ["F30", "source_author 의 엔티티(;)", both({}, "", "&lt;img src=x onerror=alert(1)&gt;"), "source_author"],
  ["F31", "source_blog 다른 값", both({ source_blog: '"Evil Blog"' }), "source_blog"],
  ["F32", "image 숨김 파일명", both({ image: '"/assets/catblog/demo-post/.hidden"' }), "image 는"],
  ["F33", "image 프로토콜 상대", both({ image: '"//evil.example/x.png"' }), "image 는"],
  ["F34", "image 파일 없음", both({ image: '"/assets/catblog/demo-post/missing.png"' }), "image 파일 없음"],
  ["F35", "bidi 제어 문자(U+202E)", both({ title: '"a\u202eb"' }), "제어·양방향"],
  ["F36", "보이지 않는 문자(U+200B)", both({ short_title: '"a\u200bb"' }), "제어·양방향"],
  ["F37", "layout 다른 값", both({ layout: '"default"' }), "layout"],
  ["F38", "lang 잘못된 값", { ko: {}, en: { fm: { lang: '"xx"' } } }, "lang"],
];



export const PASS = [
  ["P1", "실제 코드펜스 안의 <script>·javascript:·on*= 는 허용", body(`${fence}html\n<script>alert(1)</script>\n<a href="javascript:void(0)" onclick="x()">t</a>\n${fence}`)],
  ["P2", "표준 figure/img + onerror 폴백 + relative_url 이미지", body(`<figure class="screenshot"><img src="${IMG}" alt="x" loading="lazy" onerror="this.style.display='none';this.parentNode.classList.add('pending')"><figcaption>c</figcaption></figure>`)],
  ["P3", "<details>/<summary> 와 마크다운 링크", body("<details><summary>More</summary>\n\ntext [link](https://learn.microsoft.com/)\n\n</details>")],
  ["P4", "image 프론트매터가 한 줄 로컬 경로", both({ image: '"/assets/catblog/demo-post/a.png"' })],
  ["P5", "title/description 에 & (실제 게시본)", both({ title: '"Copilot & Agents"', description: '"A & B"' })],
  ["P6", "실제 게시본의 안전한 인라인 style(grid 레이아웃)", body('<div class="gap-3" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));">\n<section class="border rounded-3" style="min-width: 0; padding: 1rem;">text</section>\n</div>')],
  ["P7", "코드 스팬 안 꺾쇠 플레이스홀더", body("Replace `<tenant-id>` and `<TENANT_ID>` before you run it.")],
  ["P8", "목록 항목 안 들여쓴 펜스의 플레이스홀더", body("1. Step\n\n   ```text\n   https://<ACCOUNT_HOST>/api\n   ```\n\n2. Next")],
  ["P9", "markdown=1 블록 안의 펜스·코드 스팬", body(`<div class="info-box tip" markdown="1">\n\`<x>\`\n\n${fence}html\n<script>x</script>\n${fence}\n</div>`)],
  ["P10", "자동 링크·mailto·앵커·상대 링크", body("<https://learn.microsoft.com/>\n\n[mail](mailto:a@b.example) [anchor](#intro)")],
  ["P11", "참조형 링크 정의(https)", body('[doc][1]\n\n[1]: https://learn.microsoft.com/docs "doc"')],
  ["P12", "Liquid 이미지 마크다운", body(`![screenshot](${IMG})`)],
  ["P13", "{% raw %} 로 감싼 Liquid 예시", body("{% raw %}{{ page.title }}{% endraw %}")],
  ["P14", "<br/> 와 <hr>", body("줄<br/>바꿈\n\n<hr>")],
  ["P15", "$ 하나·{ } 는 허용", body("The price is $5 and {name} is a format.")],
  ["P16", "이스케이프된 꺾쇠 &lt;script&gt;", body("&lt;script&gt;alert(1)&lt;/script&gt; is shown literally.")],
  ["P17", "표 안 링크와 코드 스팬", body("| a | b |\n| --- | --- |\n| [x](https://ok.example) | `<y>` |")],
  ["P18", "링크 title 이 있는 마크다운 링크", body('[x](https://ok.example "title")')],
  ["P20", "목록 항목 첫 줄 바로 뒤의 들여쓴 펜스(게시본 catblog3 형태)", body("1. Step\n   ```text\n   https://<ACCOUNT_HOST>/api\n   ```\n2. Next")],
  ["P21", "블록 요소 markdown=1 안의 펜스와 목록", body("<details markdown=\"1\">\n<summary>More</summary>\n\n- item\n\n```bash\necho hi\n```\n\n</details>")],
  ["P19", "a 의 Liquid 에셋 href", body(`<a href="${IMG}">original image</a>`)],
];

// ---- 독립 보안 검토(PR #124)가 찾은 우회와 그 변형: Liquid 처리 뒤 텍스트·class/id 허용목록·코드 스팬·여러 줄 링크·상한 ----
const SCRIPT = "<script>document.title='PWNED'</script>";
REJECT.push(
  // Liquid raw 삭제가 스캐너와 kramdown 의 입력을 갈라놓는 이중 우회(렌더 게이트의 첫 nav 절단과 결합)
  ["V1", "펜스 닫는 줄의 {% raw %}{% endraw %} + 위조 nav + script", body(`${fence}text\n${fence}{% raw %}{% endraw %}\n<nav class="chapter-pagination"></nav>\n${SCRIPT}\n${fence}`), "<script> 요소 금지"],
  ["V1b", "공백 없는 {%raw%}{%endraw%}", body(`${fence}text\n${fence}{%raw%}{%endraw%}\n<nav class="chapter-pagination"></nav>\n${SCRIPT}\n${fence}`), "<script> 요소 금지"],
  ["V1c", "~~~ 펜스 변형", body(`~~~text\n~~~{% raw %}{% endraw %}\n<nav class="chapter-pagination"></nav>\n${SCRIPT}\n~~~`), "<script> 요소 금지"],
  ["V1d", "링크 목적지 중간의 raw 삽입 java{% raw %}{% endraw %}script:", body("[x](java{% raw %}{% endraw %}script:alert(1))"), "javascript:"],
  ["V1e", "raw 안의 {% endraw foo %} — Liquid 는 거기서 raw 를 끝내 뒤의 {{ }} 를 평가함", body("{% raw %}x{% endraw foo %}{{ page.title }}{% endraw %}"), "{% endraw … %} 변형이 있음"],
  ["V1f", "공백 제어 {%- raw -%} 는 주변 공백을 지워 해석을 갈라놓음", body("{%- raw -%}x{%- endraw -%}"), "Liquid"],
  ["V1g", "공백 제어 {{- -}}", body("{{- page.title -}}"), "Liquid"],
  // class·id 허용목록: 사이트 UI 클래스로 전체 화면 오버레이(클릭재킹)·레이아웃 가로채기
  ["V2a", "UI 클래스 오버레이 lightbox-overlay open", body('<a class="lightbox-overlay open" href="https://evil.example/login">세션 만료 — 다시 로그인</a>'), 'class "lightbox-overlay"'],
  ["V2b", "UI 클래스 mobile-overlay", body('<div class="mobile-overlay">x</div>'), 'class "mobile-overlay"'],
  ["V2c", "UI 클래스 site-header", body('<p class="site-header">x</p>'), 'class "site-header"'],
  ["V2d", "비제목 요소의 id(예약 id 가 아니어도 제목 밖은 불가)", body('<div id="note-box">x</div>'), "제목(h1~h6)에만"],
  ["V2d2", "비제목 요소의 예약 id=toc", body('<div id="toc">x</div>'), "예약 id"],
  ["V2e", "제목의 예약 id=toc-widget", body('<h2 id="toc-widget">x</h2>'), "예약 id"],
  ["V2f", "제목의 예약 id=overlay(대소문자)", body('<h2 id="Overlay">x</h2>'), "예약 id"],
  ["V2g", "허용 목록 밖 속성 role", body('<div role="button">x</div>'), "허용되지 않은 속성: role"],
  ["V2h", "렌더 전용 class(highlighter-rouge)는 소스 HTML 에서 불가", body('<div class="highlighter-rouge">x</div>'), 'class "highlighter-rouge"'],
  // 코드 스팬: 앞뒤 공백의 단일 백틱은 kramdown 에서 리터럴 — 그 안의 태그는 살아 있음
  ["V3a", "공백으로 둘러싼 단일 백틱 안의 script", body("a ` <script>alert(1)</script> ` b"), "<script> 요소 금지"],
  ["V3b", "문단 첫머리에서 공백으로 이어지는 단일 백틱", body("` <img src=x onerror=alert(1)> ` text"), "<img src>"],
  ["V3c", "닫는 백틱이 없는 줄의 script(이후 코드 스팬 가정 금지)", body("a ` b\n<script>alert(1)</script>"), "<script> 요소 금지"],
  // 링크 목적지: 줄바꿈이 URL 에서 지워져 검증과 렌더가 어긋남
  ["V4a", "여러 줄 링크 목적지 javascr⏎ipt:", body("[x](java\nscript:alert(1))"), "같은 줄에서 닫히지 않음"],
  ["V4b", "여러 줄 이미지 목적지", body("![x](https://ok.example/a.png\n)"), "같은 줄에서 닫히지 않음"],
  // 입력 정제와 상한
  ["V5a", "단독 CR", body("a\rb"), "단독 CR"],
  ["V5b", "제어 문자(ESC)", body("a\u001bb"), "제어 문자"],
  ["V5c", "링크 목적지 2048자 초과", body(`[a](${"x".repeat(3000)})`), "링크 목적지가"],
  ["V5d", "한 줄 20000자 초과", body("a".repeat(21000)), "줄이 20000자를 넘음"],
);
PASS.push(
  ["P22", "공백으로 둘러싼 단일 백틱(리터럴)과 진짜 코드 스팬이 섞인 문장", body("Use ` and ` as separators, then `<tenant-id>` and ``a ` b`` here.")],
  ["P23", "kramdown 각주·작업 목록·표 정렬", body("Text[^1]\n\n[^1]: note\n\n- [ ] todo\n- [x] done\n\n| a | b |\n|:--|--:|\n| 1 | 2 |")],
  ["P24", "허용 class 조합(info-box tip/warning)·제목 id", body('<div class="info-box warning" markdown="1">\n**Note** text\n</div>\n\n<h3 id="custom-id">Step</h3>')],
  ["P25", "정상 raw 예시와 코드펜스 닫는 줄", body(`${fence}text\n{% raw %}{{ example }}{% endraw %}\n${fence}\n\nafter`)],
);

// ---- 차등 퍼저(실제 kramdown 과 대조)가 찾은 해석 차이: 컨테이너 경계·raw 요소·표식 줄 펜스·Liquid 토큰화 ----
REJECT.push(
  ["V1h", "{ 바로 뒤의 {%raw%} 는 태그가 아니라 변수 토큰(Liquid SyntaxError — 빌드가 깨짐)", body("x {{%raw%}{%endraw%}::nomarkdown} y"), "허용되지 않은 Liquid"],
  ["V1i", "짝 없는 {% endraw %}", body("a {% endraw %} b"), "Liquid"],
  ["V1j", "닫히지 않은 {{ (끝 표지 없음)", body("a {{ b"), "Liquid"],
  ["V6a", "인용문 안 HTML 블록이 빈 줄로 닫힌 뒤의 여러 줄 링크 목적지", body('> <div markdown="0">\n\n   [x](java\n   script:alert(1))\n   </div>'), "같은 줄에서 닫히지 않음"],
  ["V6b", "목록 항목 안 <pre> 가 다음 항목에서 닫히면 안의 태그는 라이브", body('1. <pre>\n1. `<div markdown="1">`<img src="x" onerror="alert(1)">`</div>\n- </pre>'), "<img src>"],
  ["V6c", "목록 표식 줄에서 시작하는 코드펜스(정보 문자열에 따옴표)", body('*   ```js"onclick="alert(1)\n   plain code\n   ```'), "표식과 같은 줄에서 시작하는 코드펜스"],
  ["V6d", "인용문 표식 줄의 4개 백틱 펜스", body("> ````\n> plain code\n> ```"), "표식과 같은 줄에서 시작하는 코드펜스"],
  ["V6e", "열린 목록 항목보다 덜 들여쓴 펜스 표식(빈 줄 없음)", body("1. item\n ~~~html\n> [1]: javascript:alert(1)\n\n[x][1]\n~~~~\ntext"), "코드펜스 앞에는 빈 줄이 필요함"],
  ["V6f", "들여쓴 코드블록 후보 안의 <div markdown=0> 이 이후 줄의 코드 스팬 판단을 바꾸지 못함", body('      <div markdown="0">\n\n   x \\\\`<div markdown="1">`<img src="x" onerror="alert(1)">`</div>``\n   </div>'), "<img src>"],
  ["V6g", "목록 항목 첫 줄의 <summary> 안 가짜 펜스(kramdown 은 코드블록으로 읽지 않음)", body('- <summary markdown="1">\n   ``` js\n   - [1]: javascript:alert(1)\n   \n   [x][1]\n   ````\n</summary>\n\n1. item'), "코드펜스 앞에는 빈 줄이 필요함"],
);

// ---- markdown="1" 블록 요소를 같은 줄에서 닫는 형태(kramdown 이 끝 태그를 짝으로 읽지 않아 글자로 남기고 뒤의 본문이 요소 안으로 말려 듦) ----
REJECT.push(
  ["V7a", "표준 이미지 모양에서 figcaption markdown=1 을 같은 줄에서 닫음(이 파이프라인의 이전 이슈 템플릿이 지시하던 깨지는 형태)", body(`<figure class="screenshot"><img src="${IMG}" alt="x" loading="lazy"><figcaption markdown="1">캡션</figcaption></figure>\n\n뒤따르는 본문`), "시작 태그 뒤에 같은 줄 내용이 있음"],
  ["V7b", "div markdown=1 을 같은 줄에서 닫음", body('<div markdown="1">내용</div>'), "같은 줄 내용이 있음"],
);
PASS.push(
  ["P26", "figcaption 은 markdown 속성 없이 글자만 쓰는 표준 형태", body(`<figure class="screenshot"><img src="${IMG}" alt="x" loading="lazy"><figcaption>Caption <strong>bold</strong></figcaption></figure>\n\nFollowing text`)],
  ["P27", "markdown=1 블록 요소는 시작·끝 태그를 각자 한 줄에", body('<div markdown="1">\n**bold** and `<code>`\n</div>')],
  ["P28", "p·제목 같은 인라인 전용 요소는 markdown=1 을 같은 줄에서 닫아도 됨", body('<p markdown="1">**bold** text</p>')],
);
