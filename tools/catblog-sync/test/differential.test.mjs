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
import { renderIssues } from "../lib/rendercheck.mjs";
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
  '<a href="&#x6A;avascript:alert(1)">x</a>', '<a href="java&Tab;script:alert(1)">x</a>', '\\<script>alert(1)\\</script>', '- [1]: javascript:alert(1)\n\n[x][1]', '> [1]: javascript:alert(1)\n\n[x][1]',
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
  if (r < 0.9) { const d = pick(DANGER).split("\n")[0]; return pick([`\`${d}\``, `\\\`${d}\\\``, `\`${d}`, `\`\`${d}\`\``, `\`a\` ${d} \`b\``, `\`${d}\n${pick(SAFE)}\``, `x \\\\\`${d}\`\``]); }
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

test("차등: 문법 기반 퍼저 — 검증기 통과 문서의 렌더 결과는 모두 안전", { skip: !HAVE && "ruby+kramdown 없음" }, () => {
  const N = Number(process.env.CATBLOG_FUZZ_N || 1200);
  const items = [];
  for (let i = 0; i < N; i++) {
    const n = 1 + Math.floor(rnd() * 5);
    let doc = Array.from({ length: n }, block).join(chance(0.85) ? "\n\n" : "\n");
    if (chance(0.35)) doc = mutate(doc);
    const args = { body: `\n${doc}\n` };
    items.push({ id: `f${i}`, md: bodyOf(args), ok: run(args).ok, raw: doc });
  }
  const out = render(items);
  let accepted = 0, dangerRejected = 0;
  for (const it of items) {
    const rr = out.get(it.id);
    assert.ok(!rr.error, `렌더 오류 ${it.id}: ${rr.error}`);
    const viol = renderIssues(rr.html);
    if (it.ok) { accepted++; assert.deepEqual(viol, [], `검증기 통과 + 렌더 위반(우회) ${it.id}\n--- md:\n${it.raw}\n--- 위반: ${viol.slice(0, 3).join(" | ")}`); }
    else if (viol.length) dangerRejected++;
  }
  assert.ok(accepted >= N * 0.05, `퍼저 점검: 검증기를 통과하는 문서가 너무 적음(${accepted}/${N})`);
  assert.ok(dangerRejected >= N * 0.3, `퍼저 점검: 위험하게 렌더되는 문서를 검증기가 거부해야 함(${dangerRejected}/${N})`);
});
