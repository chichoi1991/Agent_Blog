// tools/catblog-sync/test/css-classes.test.mjs — 콘텐츠가 쓸 수 있는 class·id 허용목록(lib/policy.mjs)이 사이트 CSS·레이아웃과 어긋나지 않는지 확인한다.
// 허용 class 가 position:fixed·z-index 같은 선언이 걸린 규칙에 닿으면 글이 화면 전체 오버레이(클릭재킹)를 만들 수 있고, 레이아웃이 쓰는 id 를 글이 가로채면 레이아웃 스크립트가 오동작한다.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { CONTENT_CLASSES, RENDER_ONLY_CLASSES, ROUGE_CLASSES, LANG_CLASS, RESERVED_IDS, classIssue } from "../lib/policy.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const css = readFileSync(join(ROOT, "assets", "css", "style.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rules = [];
for (const m of css.matchAll(/([^{}@;]+)\{([^{}]*)\}/g)) rules.push({ selector: m[1].trim().replace(/\s+/g, " "), body: m[2].trim().replace(/\s+/g, " ") });
const DANGEROUS_DECL = /position\s*:\s*(?:fixed|absolute|sticky)|z-index|inset\s*:/;
const classesIn = (selector) => [...selector.matchAll(/\.([A-Za-z_][\w-]*)/g)].map((m) => m[1]);

test("사이트 CSS 해석이 비어 있지 않고 알려진 오버레이 규칙을 찾는다(검사가 공허하지 않음)", () => {
  assert.ok(rules.length > 100, `rules=${rules.length}`);
  assert.ok(rules.some((r) => /\.lightbox-overlay\b/.test(r.selector) && DANGEROUS_DECL.test(r.body)), ".lightbox-overlay 의 고정 위치 규칙");
});
test("허용 class(콘텐츠·kramdown·rouge)는 position:fixed·absolute·sticky·z-index·inset 선언이 걸린 규칙에 쓰이지 않는다", () => {
  const allowed = new Set([...CONTENT_CLASSES, ...RENDER_ONLY_CLASSES, ...ROUGE_CLASSES]);
  const hits = rules.filter((r) => DANGEROUS_DECL.test(r.body)).flatMap((r) => classesIn(r.selector).filter((c) => allowed.has(c) || LANG_CLASS.test(c)).map((c) => `.${c} → ${r.selector}`));
  assert.deepEqual(hits, [], "허용 class 가 위험 선언 규칙에 닿음 — 그 class 를 허용목록에서 빼거나 규칙을 분리할 것");
});
test("UI 클래스는 허용되지 않는다: 위험 선언이 걸린 규칙의 class 는 모두 class 검사를 통과하지 못한다", () => {
  const ui = new Set(rules.filter((r) => DANGEROUS_DECL.test(r.body)).flatMap((r) => classesIn(r.selector)));
  assert.ok(ui.size > 5);
  for (const c of ui) assert.notEqual(classIssue(c, { rendered: true }), null, `.${c}`);
});
test("레이아웃·include 가 쓰는 id(속성·getElementById·querySelector('#…'))는 모두 예약 id 이다", () => {
  const found = new Set();
  for (const dir of ["_layouts", "_includes"]) {
    for (const f of readdirSync(join(ROOT, dir)).filter((x) => x.endsWith(".html"))) {
      const t = readFileSync(join(ROOT, dir, f), "utf8");
      for (const m of t.matchAll(/\bid\s*=\s*["']([^"'{}]+)["']/g)) found.add(m[1]);
      for (const m of t.matchAll(/getElementById\(\s*["']([^"']+)["']\s*\)/g)) found.add(m[1]);
      for (const m of t.matchAll(/querySelector(?:All)?\(\s*["']#([^"' .\[\]>:,]+)/g)) found.add(m[1]);
    }
  }
  assert.ok(found.size >= 5, [...found].join(","));
  assert.deepEqual([...found].filter((id) => !RESERVED_IDS.has(id)), [], "레이아웃이 쓰는 id 가 예약 id 목록에 없음 — RESERVED_IDS 에 추가할 것");
});
