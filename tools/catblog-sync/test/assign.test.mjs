// tools/catblog-sync/test/assign.test.mjs — 이슈 본문·대기 항목 선별·시도 계산·kill switch 해석
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = mkdtempSync(join(tmpdir(), "catblog-assign-"));
process.env.CATBLOG_ROOT = root;
const sync = join(root, "tools", "catblog-sync");
mkdirSync(join(sync, "incoming"), { recursive: true });
const item = (slug, extra = {}) => ({ slug, title: `Title of ${slug}`, source_url: `https://microsoft.github.io/mcscatblog/posts/${slug}/`, source_author: "some@one", source_published: "2026-12-16", images: [], status: "pending-translation", ...extra });
writeFileSync(join(sync, "incoming", "_manifest.json"), JSON.stringify({ items: [item("fresh-post", { source_published: "2026-12-17" }), item("reverted-post"), item("done-post")] }));
writeFileSync(join(sync, "state.json"), JSON.stringify({ processed: ["reverted-post", "done-post"] }));
for (const [dir, lang] of [["_chapters", "ko"], ["_chapters_en", "en"]]) { mkdirSync(join(root, dir), { recursive: true }); writeFileSync(join(root, dir, "catblog7-done-post.md"), `---\nlang: ${lang}\n---\n`); }

const { buildIssue, pendingItems, heldItems, attemptsSince, MARK_RE } = await import("../assign-copilot.mjs");
const { pipelineMode } = await import("../lib/util.mjs");

test("kill switch: on 만 live, 미설정은 dry, off 는 완전 중지, --dry-run 은 on 도 dry", () => {
  assert.equal(pipelineMode(undefined), "dry");
  assert.equal(pipelineMode(""), "dry");
  assert.equal(pipelineMode("on"), "live");
  assert.equal(pipelineMode("ON"), "dry"); // 정확히 on 만 live(워크플로 셸 비교와 동일 규칙)
  assert.equal(pipelineMode("on", { dry: true }), "dry");
  assert.equal(pipelineMode("off"), "off");
  assert.equal(pipelineMode("yes"), "dry");
});

test("이슈 본문: 마커·2파일·order YYYYMMDD·금지 규칙, 업스트림 문자열의 @멘션 제거", () => {
  const { title, body } = buildIssue(item("fresh-post", { source_published: "2026-12-17", source_sha: "a".repeat(40) }), 1);
  assert.equal(body.match(MARK_RE)[1], "fresh-post");
  assert.match(title, /\(fresh-post\)$/);
  assert.ok(body.includes("_chapters/catblog-fresh-post.md") && body.includes("_chapters_en/catblog-fresh-post.md"));
  assert.ok(body.includes("order: 20261217") && body.includes("source_sha"));
  assert.ok(body.includes("`image:` 는 쓰지 않거나") && body.includes("`<source>`"));
  assert.ok(!body.includes("@one") && !body.includes("some@"));
  assert.ok(buildIssue(item("fresh-post"), 2, ["date 누락"]).body.includes("이전 시도가 자동 검증에서 실패한 사유"));
});

test("이슈 본문: 보안 규칙(엄격한 front matter·허용 HTML·외부 이미지/video 금지·펜스 앞 빈 줄·플레이스홀더)을 Copilot 에게 알린다", () => {
  const { body } = buildIssue(item("fresh-post"), 1);
  for (const s of ["한 줄 `key: \"값\"` 형식", "`<`·`>`·`{{`·`{%`", "외부 이미지·`<video>`", "kramdown 전용 구문", "코드 스팬", "**앞에 빈 줄**", "정보 문자열은 언어 이름 한 단어"]) assert.ok(body.includes(s), s);
});

test("보류 항목(hold_reason)은 위임 대상에서 빠지고 heldItems 로 따로 나온다", () => {
  const m = JSON.parse(readFileSync(join(sync, "incoming", "_manifest.json"), "utf8"));
  writeFileSync(join(sync, "incoming", "_manifest.json"), JSON.stringify({ items: [...m.items, item("svg-post", { hold_reason: "SVG 에셋(x.svg)" })] }));
  assert.ok(!pendingItems().some((i) => i.slug === "svg-post"));
  assert.deepEqual(heldItems().map((i) => i.slug), ["svg-post"]);
  writeFileSync(join(sync, "incoming", "_manifest.json"), JSON.stringify(m));
});

test("대기 항목: 게시본이 있으면 제외, 묘비(processed)만 있는 글은 force 재스테이징 대상으로 포함", () => {
  assert.deepEqual(pendingItems().map((i) => i.slug), ["reverted-post", "fresh-post"]); // 발행일 오름차순
});

test("시도 횟수는 현재 스테이징 이후의 이슈만 센다", () => {
  const rec = [{ number: 1, state: "closed", created_at: "2026-12-01T00:00:00Z" }, { number: 2, state: "closed", created_at: "2026-12-17T10:05:00Z" }];
  assert.equal(attemptsSince(rec, "2026-12-17T10:00:00Z").length, 1);
  assert.equal(attemptsSince(rec, undefined).length, 2);
});
