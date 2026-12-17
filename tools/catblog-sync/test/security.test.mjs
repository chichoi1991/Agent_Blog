// tools/catblog-sync/test/security.test.mjs — 검증기(validate.mjs)가 위험한 입력을 거르는지 확인하는 보안 회귀 테스트.
// 페이로드 표는 security-cases.mjs. 같은 본문을 ko·en 양쪽에 넣어 대칭 규칙 때문에 엉뚱한 이유로 거부되는 일을 막고, 거부 사유(why)까지 확인해 "우연히 거부"를 가려낸다.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validatePost } from "../validate.mjs";
import { slug, PNG, getRoot, cleanup, post, run, both, body, IMG, REJECT, PASS } from "./security-cases.mjs";

after(cleanup);

for (const [id, desc, args, why] of REJECT) {
  test(`거부 ${id}: ${desc}`, () => {
    const r = run(args);
    assert.equal(r.ok, false, `통과해 버림(우회): ${desc}`);
    assert.ok(r.errors.some((e) => e.includes(why)), `거부는 됐지만 사유가 다름(기대 "${why}"):\n  ${r.errors.slice(0, 4).join("\n  ")}`);
  });
}

for (const [id, desc, args] of PASS) {
  test(`통과 ${id}: ${desc}`, () => {
    const r = run(args);
    assert.equal(r.ok, true, `오탐(정상 입력 거부):\n  ${r.errors.slice(0, 4).join("\n  ")}`);
  });
}

test("거부 FM: BOM 과 단독 CR", () => {
  const ko = post("ko", { body: "" });
  const en = post("en", { body: "" });
  assert.ok(run({ koText: "\ufeff" + ko, enText: en }).errors.some((e) => e.includes("BOM")));
  assert.ok(run({ koText: ko.replace('short_title: "S"', 'short_title: "S"\rpermalink: "/index.html"'), enText: en }).errors.some((e) => e.includes("CR")));
});
test("통과 FM: CRLF 줄바꿈은 허용(LF 로 정규화)", () => {
  assert.equal(run({ koText: post("ko").replace(/\n/g, "\r\n"), enText: post("en").replace(/\n/g, "\r\n") }).ok, true);
});

// ---- legacy(이미 게시된 글의 회귀 점검): 구조 문제만 경고, 보안 규칙은 동일 ----
test("legacy: <video> 는 허용하되 onerror 등 핸들러는 거부", () => {
  const vid = (extra = "") => body(`<video controls muted playsinline src="https://microsoft.github.io/mcscatblog/assets/posts/x/a.mp4" poster="https://microsoft.github.io/mcscatblog/assets/posts/x/a.png" title="t"${extra}></video>`);
  assert.equal(run({ ...vid(), legacy: true }).ok, true);
  assert.equal(run({ ...vid(), legacy: false }).ok, false);
  assert.ok(run({ ...vid(' onerror="alert(1)"'), legacy: true }).errors.some((e) => e.includes("onerror")));
  assert.ok(run({ ...body('<video src="https://evil.example/a.mp4"></video>'), legacy: true }).errors.some((e) => e.includes("microsoft.github.io")));
});
test("legacy: 알 수 없는 요소(꺾쇠 플레이스홀더)는 경고, 활성 속성은 오류", () => {
  const ph = run({ ...body("Use <client app name> here."), legacy: true }); // 게시본 catblog3 의 실제 형태: 닫히지 않은 알 수 없는 요소
  assert.equal(ph.ok, true);
  assert.ok(ph.warnings.some((w) => w.includes("<client>")));
  assert.equal(run({ ...body("Use <client app name> here."), legacy: false }).ok, false);
  assert.equal(run({ ...body('<client onclick="alert(1)"></client>'), legacy: true }).ok, false);
  assert.equal(run({ ...body('<client style="color:red"></client>'), legacy: true }).ok, false);
});
test("legacy: markdown=1 블록 요소를 같은 줄에서 닫은 게시본(catblog22 형태)은 경고지만 신규 글은 오류", () => {
  const inline = body(`<figure class="screenshot"><img src="{{ '/assets/catblog/demo-post/a.png' | relative_url }}" alt="x" loading="lazy"><figcaption markdown="1">캡션</figcaption></figure>`);
  const old = run({ ...inline, legacy: true });
  assert.equal(old.ok, true); assert.ok(old.warnings.some((w) => w.includes("시작 태그 뒤에 같은 줄 내용이 있음")));
  assert.equal(run({ ...inline, legacy: false }).ok, false);
});
test("legacy: 구조 문제(짝·raw 안 펜스)는 경고지만 주석·kramdown 구문은 오류", () => {
  assert.equal(run({ ...body("<div>\n\ntext\n"), legacy: true }).ok, true);
  assert.equal(run({ ...body("<!-- x -->"), legacy: true }).ok, false);
  assert.equal(run({ ...body("{: .a}"), legacy: true }).ok, false);
});

// ---- 에셋 ----
function withAssets(files, fn) {
  const r = mkdtempSync(join(tmpdir(), "catblog-assets-"));
  try {
    const d = join(r, "assets", "catblog", slug);
    mkdirSync(d, { recursive: true });
    for (const [name, content] of Object.entries(files)) writeFileSync(join(d, name), content);
    return fn(r, d);
  } finally { rmSync(r, { recursive: true, force: true }); }
}
test("에셋: SVG 거부(legacy 는 경고), 확장자≠매직 바이트 거부, 이상한 파일명 거부", () => {
  withAssets({ "x.svg": "<svg xmlns='http://www.w3.org/2000/svg'/>" }, (r) => {
    assert.ok(run({ root: r }).errors.some((e) => e.includes("SVG 에셋 금지")));
    assert.equal(run({ root: r, legacy: true }).ok, true);
  });
  withAssets({ "a.png": "<html><script>alert(1)</script></html>" }, (r) => assert.ok(run({ root: r }).errors.some((e) => e.includes("실제 형식"))));
  withAssets({ "a b.png": PNG, ".hidden.png": PNG, "a..png": PNG, "ok.png": PNG, "x.html": "<b>" }, (r) => {
    const e = run({ root: r }).errors.join("\n");
    assert.ok(e.includes("a b.png") && e.includes(".hidden.png") && e.includes("a..png") && e.includes("x.html"));
    assert.ok(!e.includes("ok.png"));
  });
});
test("에셋: 하위 디렉터리·심볼릭 링크는 정규 파일이 아니므로 거부", () => {
  withAssets({ "ok.png": PNG }, (r, d) => {
    mkdirSync(join(d, "sub"));
    assert.ok(run({ root: r }).errors.some((e) => e.includes("정규 파일이 아닌")));
  });
  withAssets({ "ok.png": PNG }, (r, d) => {
    try { symlinkSync(join(d, "ok.png"), join(d, "link.png")); } catch { return; } // 권한 없는 환경(Windows)에서는 건너뜀
    assert.ok(run({ root: r }).errors.some((e) => e.includes("정규 파일이 아닌")));
  });
});
test("적대적 입력(200KB 한도 안)도 빠르게 끝난다 — 제곱 시간 스캔으로 게이트가 지연되지 않음", () => {
  const cases = ["a](b) ".repeat(30000), "a](b ".repeat(30000), "![".repeat(90000), "{{ ".repeat(60000), "<a ".repeat(60000), Array.from({ length: 3000 }, () => "> ".repeat(60) + "x").join("\n"), " ".repeat(190000) + "x", "[a](https://x.example) ".repeat(8000), "`".repeat(190000)];
  for (const c of cases) {
    const t = performance.now();
    run({ body: `\n${c.slice(0, 190000)}\n` });
    assert.ok(performance.now() - t < 5000, `느림: ${c.slice(0, 20)}…`);
  }
});

test("검증 DoS(독립 검토 P2-1): 링크 목적지 스캔·줄 길이에 상한 — 한 줄 [a]( 반복은 제곱 시간 없이 거부되고, 여러 줄로 나눠도 빠르다", () => {
  const timed = (label, text, expectReject) => {
    const t = performance.now(), r = run({ body: `\n${text}\n` }), ms = performance.now() - t;
    assert.ok(ms < 3000, `${label}: ${Math.round(ms)}ms`);
    if (expectReject) assert.equal(r.ok, false, label);
  };
  timed("[a]( ×47,500 한 줄(190KB — 상한 없을 때 153.9초)", "[a](".repeat(47500), true);
  timed("]( ×95,000 한 줄", "](".repeat(95000), true);
  timed("[a]( 뒤에 100KB 한 줄", `[a](${"x".repeat(100000)}`, true);
  timed("[a]( ×4,750 를 40줄", Array.from({ length: 40 }, () => "[a](".repeat(4750)).join("\n"), true);
  timed("![a]( ×4,750 를 40줄", Array.from({ length: 40 }, () => "![a](".repeat(3800)).join("\n"), true);
  timed("<a  ×4,000 를 40줄", Array.from({ length: 40 }, () => "<a ".repeat(4000)).join("\n"), true);
  timed("{% raw %} ×15,000", "{% raw %}".repeat(15000), true);
  timed("` x ` ×30,000(공백 단일 백틱)", "` x ".repeat(30000), true);
  timed("백틱·꺾쇠 교차", "`<a ".repeat(25000), true);
});
test("slug 는 소문자·숫자·하이픈만", () => {
  for (const bad of ["../x", "A-b", "a_b", "-a", "a b", "a`b", "a-->b", ""]) {
    const r = validatePost({ slug: bad, koText: post("ko"), enText: post("en"), root: getRoot() });
    assert.equal(r.ok, false, bad);
    assert.ok(r.errors[0].includes("slug 형식"), bad);
  }
});
