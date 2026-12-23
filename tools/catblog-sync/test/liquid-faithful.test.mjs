// tools/catblog-sync/test/liquid-faithful.test.mjs — lib/liquid.mjs(liquidView)가 실제 Liquid 4.0.4 와 같은 텍스트를 내는지 보는 차등 테스트.
// 검증기는 liquidView 가 내놓은 텍스트를 "kramdown 이 받을 텍스트"로 보고 스캔한다. Liquid 가 오류 없이 렌더했고 liquidView 가 '깨끗하다(leftover·rawHazard 없음)'고 하면서
// 다른 텍스트를 냈다면, 검증을 통과한 문서가 다른 문서로 렌더되는 것이다(= 우회). Liquid 가 렌더에 실패하는 문서는 Jekyll 빌드를 깨뜨리므로 liquidView 가 반드시 걸러야 한다.
// 필요: ruby 와 liquid 4.0.4 gem(없으면 차등 테스트만 건너뛰고 결정적 단위 테스트는 돈다). CATBLOG_LIQ_N(기본 3000)·CATBLOG_LIQ_SEED(기본 5) 로 규모를 바꾼다.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync, readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { liquidView } from "../lib/liquid.mjs";

const probe = spawnSync("ruby", ["-e", "require 'liquid'"], { encoding: "utf8" });
const HAVE = !probe.error && probe.status === 0;
const tmp = HAVE ? mkdtempSync(join(tmpdir(), "catblog-liq-")) : null;
after(() => { if (tmp) rmSync(tmp, { recursive: true, force: true }); });

const RB = `require 'json'
require 'liquid'
module CatFilters
  def relative_url(input); "/Agent_Blog" + input.to_s; end
end
Liquid::Template.register_filter(CatFilters)
cases = JSON.parse(File.read(ARGV[0], encoding: 'UTF-8'))
out = cases.map do |s|
  begin
    { 'ok' => true, 'out' => Liquid::Template.parse(s).render({}) }
  rescue Exception => e
    { 'ok' => false }
  end
end
File.write(ARGV[1], JSON.generate(out), encoding: 'UTF-8')
`;
function liquid(items) {
  writeFileSync(join(tmp, "liq.rb"), RB);
  writeFileSync(join(tmp, "in.json"), JSON.stringify(items));
  const r = spawnSync("ruby", [join(tmp, "liq.rb"), join(tmp, "in.json"), join(tmp, "out.json")], { encoding: "utf8", maxBuffer: 1 << 28 });
  assert.equal(r.status, 0, r.stderr || r.stdout);
  return JSON.parse(readFileSync(join(tmp, "out.json"), "utf8"));
}
const clean = (v) => !(v.leftover || v.rawHazard);

// 정상: liquidView 가 깨끗하고 Liquid 출력과 같아야 하는 입력
const GOOD = [
  "{% raw %}\n```yaml\nrun: echo ${{ secrets.X }}\n```\n{% endraw %}",
  "{%raw%}a{{ b }}{%endraw%} c",
  "{% raw %}{% if x %}y{% endif %}{% endraw %}",
  "text {{ '/assets/catblog/demo-post/a.png' | relative_url }} more",
  "{% raw %}a {% b %}{% endraw %}",
];
// 위험: 어떤 충실한 모델이든 깨끗하다고 할 수 없는 입력 — liquidView 는 깨끗하다고 하면 안 된다(검증기가 거부한다)
const BAD = [
  // Liquid::Raw 는 토큰 종류와 무관하게 `{% … endraw … %}` 꼴로 끝나는 모든 토큰에서 raw 를 끝낸다 — 변수 토큰 `{{ x {% endraw %}` 도 raw 의 끝이라 뒤의 {{ … }} 가 실제로 실행된다.
  "{% raw %}{{ x {% endraw %}{{ 'a' | upcase }}{% raw %}{% endraw %}",
  "{% raw %}{{ x {% endraw %}{{ '%3Cb%3E' | url_decode }}{% raw %}{% endraw %}",
  "{% raw %}text {{ x {% endraw %}{{ 'a' | upcase }}",
  // Ruby 의 \s·\w 는 ASCII 만이라 Liquid 가 이 태그를 파싱하지 못해 빌드가 깨진다
  "{%\u00a0raw%}x{% endraw %}",
  // Liquid 의 `\s*` 는 길이 제한이 없다 — `{%` 뒤 공백이 길어도(73자 이상) endraw 로 읽어 raw 를 끝낸다(80자 창으로 잘라 읽으면 `endra` 로 읽어 놓친다)
  `{% raw %}\n{%${" ".repeat(100)}endraw%}\n{{ '%3Cb%3E' | url_decode }}\n{% raw %}\n{% endraw %}`,
];
// 차등 테스트에만 넣는 입력(깨끗하다고 했다면 출력이 같아야 한다) — 접두부 중복·유니코드 공백 변형·긴 공백
const EXTRA = [
  "{% raw %}{{ a {% b %}{% endraw %}", // Liquid 는 접두부 `{{ a ` 를 두 번 쓴다
  "{% raw %}{%\u2003endraw%}{{ 'q' }}{% endraw %}",
  "{% raw %}{% endraw\u00a0%}{{ 'q' }}{% endraw %}",
  "{{\u00a0'/assets/catblog/demo-post/a.png'\u00a0|\u00a0relative_url\u00a0}}",
  ...[1, 72, 73, 79, 80, 81, 200].flatMap((n) => [`{% raw %}{%${" ".repeat(n)}endraw%}{{ 'q' }}{% raw %}{% endraw %}`, `{% raw %}{%${"\n".repeat(n)}endraw\t%}x{% raw %}{% endraw %}`, `{% raw %}a{%${" ".repeat(n)}raw%}b{% endraw %}`]),
];

test("liquidView: 정상 입력은 깨끗하고, 모델링할 수 없는 입력은 깨끗하다고 하지 않는다", () => {
  for (const s of GOOD) assert.ok(clean(liquidView(s, "demo-post")), `정상 입력을 거부함: ${JSON.stringify(s)}`);
  for (const s of BAD) assert.ok(!clean(liquidView(s, "demo-post")), `Liquid 해석과 어긋나는데 깨끗하다고 함: ${JSON.stringify(s)}`);
});

// 고정 입력 + 시드 고정 무작위 입력으로 실제 Liquid 와 대조한다.
const A = "{{ '/assets/catblog/demo-post/a.png' | relative_url }}";
const TOK = [
  "{", "}", "%", "{{", "{%", "%}", "}}", "{% raw %}", "{% endraw %}", "{%raw%}", "{%endraw%}", "{%- raw -%}", "{%- endraw -%}", "{%\u00a0raw%}", "{% endraw\u00a0%}", "{%\u2003endraw%}",
  "{% endrawx %}", "{% endraw x %}", "{% rawx %}", "{{ x {% endraw %}", "{{ y {% endraw %}", "{{ ", " }}", "{{ 'abc' | upcase }}", "{{ 'q' }}", "{% assign y = 1 %}", "{% comment %}", "{% endcomment %}", "{% if true %}", "{% endif %}",
  `{%${" ".repeat(75)}`, `${" ".repeat(75)}endraw%}`, `{%${" ".repeat(75)}endraw%}`, `{%${" ".repeat(75)}raw%}`, `{%${"\n".repeat(80)}endraw%}`,
  A, "{{" + A, "{" + A, A + "}", "x", "y", " ", "\n", "\t", "-", "|", "'", "<script>", "```", "{{- 'a' -}}", "{%-", "-%}", "{% raw%}", "{%raw %}", "{% endraw%}", "{%\nendraw\n%}", "{%\nraw\n%}",
];
let seed = Number(process.env.CATBLOG_LIQ_SEED || 5) >>> 0;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];

test("차등: liquidView 가 깨끗하다고 한 입력은 실제 Liquid 출력과 같고, Liquid 가 렌더에 실패하는 입력은 깨끗하다고 하지 않는다", { skip: !HAVE && "ruby+liquid 없음" }, () => {
  const N = Number(process.env.CATBLOG_LIQ_N || 3000);
  const items = [...GOOD, ...BAD, ...EXTRA];
  for (let i = 0; i < N; i++) { const k = 2 + Math.floor(rnd() * 12); let s = ""; for (let j = 0; j < k; j++) s += pick(TOK); items.push(s); }
  const out = liquid(items);
  const textDiff = [], buildBreak = [];
  items.forEach((s, i) => {
    const v = liquidView(s, "demo-post");
    if (!clean(v)) return;
    if (!out[i].ok) buildBreak.push(s);
    else if (v.text !== out[i].out) textDiff.push({ s, js: v.text, rb: out[i].out });
  });
  const show = (xs) => xs.slice(0, 3).map((x) => JSON.stringify(x.s ?? x)).join("\n");
  assert.equal(textDiff.length, 0, `liquidView 가 깨끗하다고 했지만 실제 Liquid 출력이 다름 ${textDiff.length}건:\n${show(textDiff)}`);
  assert.equal(buildBreak.length, 0, `실제 Liquid 가 렌더에 실패하는데 liquidView 가 깨끗하다고 함(빌드가 깨짐) ${buildBreak.length}건:\n${show(buildBreak)}`);
});
