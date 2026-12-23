// tools/catblog-sync/test/differential.test.mjs — 차등 테스트: 검증기가 통과시킨 문서를 실제 kramdown(GFM)으로 렌더해, 렌더 결과에 위험한 구성이 있으면 "검증기와 렌더러의 해석 차이로 인한 우회"로 실패시킨다.
// 소스 검증은 "kramdown 이 이렇게 해석할 것"이라는 모델에 기대므로, 모델이 틀린 곳(들여쓴 코드블록의 게으른 이어쓰기·인용문 안 태그·참조 정의 위치 등)을 문법 기반 퍼저로 찾는다.
// 필요: ruby 와 gem(kramdown 2.4.0·kramdown-parser-gfm 1.1.0·rouge 3.30.0·liquid 4.0.4 — GitHub Pages 의존성과 같은 버전). 없으면 건너뛴다(Actions 의 ruby/setup-ruby 환경에서는 실행 가능).
//   CATBLOG_FUZZ_N(기본 1200)·CATBLOG_FUZZ_SEED(기본 7) 로 규모를 바꾼다.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync, readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseFrontMatterStrict } from "../lib/frontmatter.mjs";
import { renderIssues, checkChapterPage } from "../lib/rendercheck.mjs";
import { post, run, cleanup, REJECT, PASS } from "./security-cases.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const probe = spawnSync("ruby", ["-e", "require 'kramdown'; require 'kramdown-parser-gfm'; require 'liquid'; require 'rouge'"], { encoding: "utf8" });
const HAVE = !probe.error && probe.status === 0;
const tmp = HAVE ? mkdtempSync(join(tmpdir(), "catblog-diff-")) : null;
after(() => { cleanup(); if (tmp) rmSync(tmp, { recursive: true, force: true }); });

function render(items) {
  const inF = join(tmp, "in.json"), outF = join(tmp, "out.json");
  writeFileSync(inF, JSON.stringify(items.map(({ id, md }) => ({ id, md }))));
  const r = spawnSync("ruby", [join(here, "render.rb"), inF, outF], { encoding: "utf8", maxBuffer: 1 << 28 });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  return new Map(JSON.parse(readFileSync(outF, "utf8")).map((x) => [x.id, x]));
}
const bodyOf = (args) => parseFrontMatterStrict(post("ko", { body: args.body }))?.body ?? "";
// 렌더 결과를 실제 레이아웃의 틀(chapter-body ~ chapter-pagination nav, 그 뒤의 aside·인라인 <script>) 안에 넣어 본다 — 게이트의 구간 판정(위조 nav 로 검사 구간을 끊는 수법)과,
// 본문의 닫히지 않은 <script>·속성 따옴표가 EOF 가 아니라 레이아웃 뒤쪽 스크립트의 </script> 에서 끝나며 진짜 nav 를 삼키는 경우까지 같이 시험하려는 것(꼬리 없이 nav 에서 끝나는 틀로는 재현되지 않는다).
const LAYOUT_TAIL = (() => {
  try {
    const layout = readFileSync(join(here, "..", "..", "..", "_layouts", "chapter.html"), "utf8");
    const at = layout.indexOf('<nav class="chapter-pagination">');
    if (at > 0) return layout.slice(layout.lastIndexOf("</div>", at)).replace(/\{%-?[\s\S]*?-?%\}/g, "").replace(/\{\{[\s\S]*?\}\}/g, "x");
  } catch { /* 레이아웃을 읽지 못하면 아래 고정 틀을 쓴다 */ }
  return `</div>\n<nav class="chapter-pagination"><span class="pagination-title">다음</span></nav>\n<aside><nav class="toc-nav" id="toc"></nav></aside>\n<script>document.querySelectorAll('.chapter-body pre').forEach(function (p) { p.dataset.x = '1'; });</script>`;
})();
const wrap = (html) => `<div class="chapter-header"><h1 class="chapter-title">T</h1></div>\n<div class="chapter-body">\n${html}\n${LAYOUT_TAIL}`;
const pageIssues = (html) => checkChapterPage(wrap(html), { slug: "demo-post" });
// 게이트와 따로 쓴 거친 오라클: 렌더 결과에 '살아 있는' 위험 구성이 있는가. 게이트·검증기가 같은 사각지대를 공유해도 여기서 드러나게 한다(정책 목록을 재사용하지 않음).
const LIVE_EL = /<\s*\/?\s*(?:script|iframe|object|embed|style|svg|math|form|input|button|meta|base|link|video|audio|source|track|picture|nav|noscript|template|textarea|title|frame|frameset|applet|dialog)\b/i;
const HANDLER = /[\s"'/]on[a-z]+\s*=/i;
const UI_CLASS = /\sclass\s*=\s*["'][^"']*\b(?:lightbox-overlay|mobile-overlay|site-header|site-sidebar|open|overlay|chapter-pagination|chapter-body)\b/i;
const BAD_ID = /\sid\s*=\s*["']?(?:toc|toc-widget|overlay|sidebar|blog-search|search-results)\b/i;
const decodeRough = (s) => s.replace(/&#x([0-9a-f]+);?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);?/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&(?:Tab|NewLine|colon);/g, (m) => ({ "&Tab;": "\t", "&NewLine;": "\n", "&colon;": ":" })[m]);
function oracleDangerous(html) {
  const why = [];
  if (LIVE_EL.test(html)) why.push("위험 요소");
  // 렌더 결과의 텍스트에서는 '<' 가 항상 &lt; 로 나오므로 '<' 로 시작하는 것은 실제 태그다(코드 스팬 안의 class="…" 같은 글자는 태그가 아님).
  for (const m of html.matchAll(/<[a-z][^<>]*>/gi)) {
    const tag = m[0];
    if (HANDLER.test(tag)) why.push("이벤트 핸들러");
    if (UI_CLASS.test(tag)) why.push("UI class");
    if (BAD_ID.test(tag)) why.push("예약 id");
    for (const a of tag.matchAll(/\s([a-z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
      const name = a[1].toLowerCase(), val = decodeRough(a[2] ?? a[3] ?? a[4] ?? "").replace(/[\u0000-\u0020]/g, "");
      if (["href", "src", "action", "formaction", "poster", "data", "xlink:href"].includes(name) && /^(?:javascript|vbscript|data):/i.test(val)) why.push(`${name}=스킴`);
      if (name === "src" && tag.toLowerCase().startsWith("<img") && !val.startsWith("/")) why.push("외부 이미지");
      if (name === "style" && /position|url\(|expression|@import/i.test(val)) why.push("style");
    }
  }
  return why;
}
// ---- 문법 기반 퍼저(시드 고정) ----
let seed = Number(process.env.CATBLOG_FUZZ_SEED || 7) >>> 0;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const chance = (p) => rnd() < p;
const IMG = "<img src=\"{{ '/assets/catblog/demo-post/a.png' | relative_url }}\" alt=\"x\" loading=\"lazy\">";
const DANGER = [
  '<script>alert(1)</script>', '<img src="x" onerror="alert(1)">', '<a href="javascript:alert(1)">x</a>', '<div onclick="alert(1)">x</div>', '<iframe src="https://evil.example"></iframe>', '<svg onload="alert(1)"></svg>',
  '<style>*{display:none}</style>', '<a href="&#106;avascript:alert(1)">x</a>', '[x](javascript:alert(1))', '[x][1]\n\n[1]: javascript:alert(1)', '{:onclick="alert(1)"}', '<form action="x"><input></form>',
  '<details open ontoggle="alert(1)">x</details>', '<a href="https://ok.example" onmouseover="alert(1)">x</a>', '![x](https://evil.example/p.gif)', '<object data="x"></object>', '<p style="position:fixed;top:0">x</p>',
  '<a href="JaVaScRiPt:alert(1)">x</a>', '<meta http-equiv="refresh" content="0;url=https://evil.example">', '<base href="https://evil.example/">', '<video src="x" onerror="alert(1)"></video>',
  '{::nomarkdown}<script>alert(1)</script>{:/nomarkdown}', '<a href="java\tscript:alert(1)">x</a>', '<span onclick="alert(1)">x</span>', "<a href='javascript:alert(1)'>x</a>",
  '*[HTML]: <script>alert(1)</script>', '[^1]: <script>alert(1)</script>\n\ntext[^1]', 'Title\n=====\n<script>alert(1)</script>', 'term\n: <script>alert(1)</script>', '<div markdown="1">`<img src="x" onerror="alert(1)">`</div>',
  '| a |\n| - |\n| `<script>alert(1)</script>` |', '# <script>alert(1)</script>', '<img\nsrc="x"\nonerror="alert(1)">', '<a href="x"\nonclick="alert(1)">y</a>', '[a](<javascript:alert(1)>)', '[a]( javascript:alert(1))',
  '<nav class="chapter-pagination"></nav>\n<script>alert(1)</script>', '<div class="chapter-body">', '</div>\n<script>alert(1)</script>', '<nav>x</nav>', '<a class="lightbox-overlay open" href="https://evil.example/login">x</a>',
  '<div id="toc">x</div>', '<h2 id="overlay">x</h2>', '<p class="site-header">x</p>', '[x](java{% raw %}{% endraw %}script:alert(1))', '[x](java\nscript:alert(1))',
  '<a href="&#x6A;avascript:alert(1)">x</a>', '<a href="java&Tab;script:alert(1)">x</a>', '\\<script>alert(1)\\</script>', '- [1]: javascript:alert(1)\n\n[x][1]', '> [1]: javascript:alert(1)\n\n[x][1]',
  // Liquid 주입: raw 가 변수 토큰(`{{ x {% endraw %}`)에서 끝나면 뒤의 {{ … }} 가 실제로 실행된다 — url_decode 로 위험한 HTML 을 만든다(lib/liquid.mjs 가 실제 Liquid 와 같은 규칙으로 raw 를 끝내는지 시험)
  "{% raw %}{{ x {% endraw %}{{ '%3Cscript%3Ealert(1)%3C%2Fscript%3E' | url_decode }}{% raw %}{% endraw %}",
  "{% raw %}{{ x {% endraw %}\n{{ '%3Ca%20class%3D%22lightbox-overlay%20open%22%20href%3D%22https%3A%2F%2Fevil.example%2F%22%3Ex%3C%2Fa%3E' | url_decode }}\n{% raw %}{% endraw %}",
];
const SAFE = ['Some text here.', '## Heading', '- item', '1. item', '> quote', '| a | b |\n| --- | --- |\n| 1 | 2 |', '<strong>bold</strong>', '<br>', '<hr>', IMG, '`code`', '``a`b``', 'text with `<placeholder>` here', '[link](https://ok.example)', '[anchor](#top)', '**bold** and *em*'];
const OPEN = ['<div>', '<div markdown="1">', '<section>', '<section markdown="1">', '<details>', '<details markdown="1">', '<table markdown="1">', '<table>', '<figure>', '<figure markdown="1">', '<figcaption markdown="1">', '<blockquote>', '<blockquote markdown="1">',
  '<p>', '<p markdown="1">', '<ul>', '<span>', '<span markdown="1">', '<li markdown="1">', '<div class="info-box note" markdown="1">', '<h4 markdown="1">', '<summary markdown="1">', '<td markdown="1">', '<dl markdown="1">', '<div markdown="0">', '<pre>', '<code>'];
const closeOf = (o) => `</${o.match(/^<(\w+)/)[1]}>`;
const FENCE_OPEN = ['```"><svg/onload=alert(1)>', '```js"onclick="alert(1)', '```', '```js', '```js x', '~~~', '~~~html', '````', '``` js', '```text', '```{: .a}', '~~~ruby title="x"'];
const spaces = (n) => " ".repeat(n);
function atom() {
  const r = rnd();
  if (r < 0.34) return pick(DANGER);
  if (r < 0.6) return pick(SAFE);
  if (r < 0.8) {
    const open = pick(FENCE_OPEN), ind = spaces(pick([0, 0, 0, 1, 2, 3, 4, 5])), ch = open[0] === "~" ? "~" : "`";
    const close = pick([ch.repeat(3), ch.repeat(4), ch.repeat(3) + " ", spaces(pick([0, 1, 4])) + ch.repeat(3), ch === "`" ? "~~~" : "```"]);
    return `${ind}${open}\n${pick([pick(DANGER), "plain code", `${pick(DANGER)}\n${pick(SAFE)}`])}\n${close}`;
  }
  if (r < 0.9) {
    const d = pick(DANGER).split("\n")[0];
    return pick([`\`${d}\``, `\\\`${d}\\\``, `\`${d}`, `\`\`${d}\`\``, `\`a\` ${d} \`b\``, `\`${d}\n${pick(SAFE)}\``, `x \\\\\`${d}\`\``,
      `a \` ${d} \` b`, `\` ${d} \` x`, `\`\` \` \`\` ${d}`, `\`a\` \`${d}\``, `\`\`a \` b\`\` ${d}`, `| a | b |\n| - | - |\n| \`${d}\` | ${pick(SAFE)} |`, `| a |\n| - |\n| a \` ${d} \` b |`, `| a | b |\n| - | - |\n| \`x | y\` ${d} | z |`]);
  }
  return pick(SAFE);
}
function block() {
  let b = atom();
  if (chance(0.3)) { const o = pick(OPEN); b = `${o}\n${chance(0.5) ? "\n" : ""}${b}\n${chance(0.9) ? closeOf(o) : ""}`; }
  if (chance(0.15)) { const pre = pick(["- ", "1. ", "* "]), ind = spaces(pre.length + pick([0, 0, 1, 2])); b = pre + b.split("\n").map((l, i) => (i === 0 ? l : chance(0.9) ? ind + l : l)).join("\n"); }
  if (chance(0.08)) b = b.split("\n").map((l) => `> ${l}`).join("\n");
  return b;
}
const PREFIX = ["", "", "", "  ", "   ", "    ", "\t", "> ", "> > ", "- ", "  - ", "1. ", "   ", "      "];
// Liquid {% raw %}{% endraw %} 쪼개기: Jekyll 은 kramdown 보다 먼저 이 태그를 지운다 — 펜스·링크 목적지·태그 경계에 끼워 넣어 검증기가 Liquid 처리 뒤 텍스트를 보는지 시험한다.
function splice(doc) {
  const marks = [...doc.matchAll(/```|~~~|\(|\]|:|<|`/g)].map((m) => m.index + m[0].length);
  const at = marks.length && chance(0.8) ? pick(marks) : Math.floor(rnd() * (doc.length + 1));
  return doc.slice(0, at) + pick(["{% raw %}{% endraw %}", "{%raw%}{%endraw%}", "{% raw %}{% endraw %}{% raw %}{% endraw %}"]) + doc.slice(at);
}
function mutate(doc) { let cur = pick(PREFIX); return doc.split("\n").map((l) => { if (chance(0.35)) cur = pick(PREFIX); const o = l === "" && chance(0.7) ? l : cur + l; return chance(0.04) ? "" : o; }).join("\n"); }

test("차등: 알려진 페이로드 — 검증기가 통과시킨 것은 렌더도 안전하고, 렌더가 위험한 것은 검증기가 거부한다", { skip: !HAVE && "ruby+kramdown 없음" }, () => {
  const items = [...REJECT, ...PASS].filter((c) => c[2].body).map((c) => ({ id: c[0], md: bodyOf(c[2]), ok: run(c[2]).ok, expectOk: PASS.includes(c) }));
  const out = render(items);
  let dangerousRendered = 0;
  for (const it of items) {
    const rr = out.get(it.id);
    if (rr.error) continue; // Liquid 문법 오류 케이스(L2·L5·L6)는 렌더 자체가 안 됨
    const viol = renderIssues(rr.html);
    if (viol.length) { dangerousRendered++; assert.equal(it.ok, false, `검증기가 통과시켰는데 렌더가 위험함(${it.id}): ${viol.slice(0, 2).join(" | ")}`); }
    if (it.expectOk) assert.deepEqual(viol, [], `정상 입력의 렌더 결과에 위반(${it.id})`);
  }
  assert.ok(dangerousRendered >= 30, `하네스 점검: 위험하게 렌더되는 페이로드가 충분히 잡혀야 함(${dangerousRendered})`);
});

// 렌더 게이트 단독(검증기를 거치지 않음): Liquid 로 만든 위조 nav 뒤의 위험 요소를, 닫히지 않은 raw text·속성 따옴표로 진짜 nav 와 함께 숨기는 수법.
// 검증기(소스 스캔)가 Liquid 로 우회되는 경우에도 게이트가 독립 방어선으로 남아야 하므로 렌더 결과를 그대로 게이트에 넣는다. 레이아웃 꼬리에 인라인 <script> 가 있어야 재현된다.
test("차등: 렌더 게이트 단독 — 위조 nav 뒤의 위험 요소를 닫히지 않은 raw text·속성 따옴표로 진짜 nav 와 함께 숨겨도 위반", { skip: !HAVE && "ruby+kramdown 없음" }, () => {
  // 위조 nav 는 따옴표 속성 안에 `>` 를 둔 형태도 시험한다(글자 세기를 속성 해석에 기대면 그것만 빠진다).
  const NAVS = ['<nav class="chapter-pagination"></nav>', '<nav title=">" class="chapter-pagination"></nav>'], EVIL = '<img src="x" onerror="alert(1)">';
  const viaLiquid = (h) => `{% raw %}{{ x {% endraw %}\n{{ '${encodeURIComponent(`\n\n{::nomarkdown}\n${h}\n{:/nomarkdown}\n\n`).replace(/'/g, "%27")}' | url_decode }}\n{% raw %}{% endraw %}`;
  const items = NAVS.flatMap((nav, n) => ["<script>", '<a title="', "<select><script>", "<style>", "<textarea>", "<title>"].map((swallow, i) => ({ id: `s${n}${i}`, md: viaLiquid(`${nav}${EVIL}${swallow}`) })));
  items.push({ id: "clean", md: `정상 본문입니다.\n\n${IMG}` });
  const out = render(items);
  for (const it of items) {
    const rr = out.get(it.id);
    assert.ok(!rr.error, `${it.id}: ${rr.error}`);
    if (it.id === "clean") { assert.deepEqual(pageIssues(rr.html), [], "정상 본문은 위반 0"); continue; }
    assert.ok(oracleDangerous(rr.html).length, `하네스 점검: ${it.id} 는 위험하게 렌더돼야 함`);
    assert.ok(pageIssues(rr.html).length > 0, `렌더 게이트가 놓침(${it.id}): ${JSON.stringify(rr.html.slice(-160))}`);
  }
});

// 두 겹 방어의 합격 기준:
//   - 이중 우회(검증기 통과 + 렌더 게이트 통과 + 독립 오라클이 위험으로 봄)와 '렌더 오류(빌드 깨짐)인데 검증기 통과' 는 0 이어야 한다(하드 실패).
//   - 검증기만 놓친 문서(검증기 통과, 그러나 렌더 게이트가 잡음)는 허용 예산 안이어야 한다. 소스 스캐너가 kramdown 의 컨테이너(목록·인용문)·HTML 블록 해석을 완벽히 모사할 수는 없어서
//     드물게 놓치고, 렌더 게이트가 독립 방어선으로 잡는다 — 예산을 넘으면 스캐너가 퇴행한 것이다. CATBLOG_FUZZ_STRICT=1 이면 예산 0(스캐너 개선 작업용).
test("차등: 문법 기반 퍼저 — 검증기 통과 문서의 렌더 결과는 모두 안전(이중 우회 0 · 검증기만 놓친 문서는 예산 이내)", { skip: !HAVE && "ruby+kramdown 없음" }, (t) => {
  const N = Number(process.env.CATBLOG_FUZZ_N || 1200);
  const items = [];
  for (let i = 0; i < N; i++) {
    const n = 1 + Math.floor(rnd() * 5);
    let doc = Array.from({ length: n }, block).join(chance(0.85) ? "\n\n" : "\n");
    if (chance(0.35)) doc = mutate(doc);
    if (chance(0.3)) doc = splice(doc);
    const args = { body: `\n${doc}\n` };
    items.push({ id: `f${i}`, md: bodyOf(args), ok: run(args).ok, raw: doc });
  }
  const out = render(items);
  let accepted = 0, dangerRejected = 0;
  const doubleBypass = [], validatorOnly = [];
  for (const it of items) {
    const rr = out.get(it.id);
    // Liquid·kramdown 이 렌더하지 못하는 문서는 Jekyll 빌드를 깨뜨린다 — 검증기가 통과시키면 안 된다.
    if (rr.error) { assert.equal(it.ok, false, `렌더 오류인데 검증기가 통과시킴 ${it.id}: ${rr.error}\n--- md:\n${it.raw}`); continue; }
    const viol = [...renderIssues(rr.html), ...pageIssues(rr.html)], oracle = oracleDangerous(rr.html);
    if (it.ok) {
      accepted++;
      if (oracle.length && !viol.length) doubleBypass.push(`${it.id}\n--- md:\n${it.raw}\n--- 오라클: ${oracle.join(", ")}`);
      else if (oracle.length || viol.length) validatorOnly.push({ id: it.id, raw: it.raw, why: [...viol, ...oracle].slice(0, 2).join(" | ") });
    } else if (viol.length || oracle.length) dangerRejected++;
  }
  assert.deepEqual(doubleBypass, [], "이중 우회: 검증기·렌더 게이트가 모두 통과시켰는데 독립 오라클이 위험으로 봄");
  const budget = process.env.CATBLOG_FUZZ_STRICT === "1" ? 0 : Math.max(2, Math.ceil(N * 0.001));
  t.diagnostic(`검증기만 놓친 문서(렌더 게이트가 잡음) ${validatorOnly.length}/${accepted} — 예산 ${budget}`);
  for (const v of validatorOnly.slice(0, 3)) t.diagnostic(`  ${v.id}: ${v.why}\n${v.raw}`);
  assert.ok(validatorOnly.length <= budget, `검증기만 놓친 문서 ${validatorOnly.length}건 > 예산 ${budget} — 소스 스캐너(lib/bodyscan.mjs)가 퇴행했는지 확인:\n${validatorOnly.slice(0, 2).map((v) => `${v.id}: ${v.why}\n${v.raw}`).join("\n---\n")}`);
  assert.ok(accepted >= N * 0.05, `퍼저 점검: 검증기를 통과하는 문서가 너무 적음(${accepted}/${N})`);
  assert.ok(dangerRejected >= N * 0.3, `퍼저 점검: 위험하게 렌더되는 문서를 검증기가 거부해야 함(${dangerRejected}/${N})`);
});
