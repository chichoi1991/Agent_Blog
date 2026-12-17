// tools/catblog-sync/test/assets.test.mjs — 스테이징 에셋 판정(확장자·파일명·매직 바이트·SVG 거부)과 slug 형식
import test from "node:test";
import assert from "node:assert/strict";
import { sniffImage, assetIssue, SLUG_RE } from "../lib/assets.mjs";

const hex = (h) => Buffer.from(h, "hex");
const WEBP = Buffer.concat([Buffer.from("RIFF"), hex("24000000"), Buffer.from("WEBPVP8 ")]);
const AVIF = Buffer.concat([hex("00000020"), Buffer.from("ftypavif"), hex("00000000")]);
const SAMPLES = { png: hex("89504e470d0a1a0a0000"), jpeg: hex("ffd8ffe000104a46"), gif: Buffer.from("GIF89a....."), webp: WEBP, avif: AVIF };

test("sniffImage: 매직 바이트로 형식을 판별하고 그 밖은 null", () => {
  for (const [k, b] of Object.entries(SAMPLES)) assert.equal(sniffImage(b), k);
  assert.equal(sniffImage(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>")), null);
  assert.equal(sniffImage(Buffer.from("<html><script>alert(1)</script>")), null);
  assert.equal(sniffImage(Buffer.alloc(0)), null);
});
test("assetIssue: 확장자와 실제 형식이 같아야 통과, SVG·이상한 파일명·알 수 없는 확장자는 거부", () => {
  assert.equal(assetIssue("a.png", SAMPLES.png), null);
  assert.equal(assetIssue("a.JPG", SAMPLES.jpeg), null);
  assert.equal(assetIssue("a.webp", WEBP), null);
  assert.match(assetIssue("a.png", SAMPLES.jpeg), /실제 형식\(jpeg\)/);
  assert.match(assetIssue("a.png", Buffer.from("<html>")), /알 수 없음/);
  assert.match(assetIssue("x.svg", Buffer.from("<svg/>")), /SVG 에셋 금지/);
  assert.match(assetIssue("x.html", Buffer.from("<b>")), /허용되지 않은 확장자/);
  for (const bad of ["a b.png", ".hidden.png", "a..png", "../a.png", "a/b.png", "a\\b.png", "한글.png", "a.png ", "-a.png"]) assert.ok(assetIssue(bad, SAMPLES.png), bad);
});
test("SLUG_RE: 소문자·숫자·하이픈, 첫 글자는 영숫자", () => {
  for (const ok of ["a", "abc-def", "0-1", "snowflake-mcp-copilot-studio"]) assert.ok(SLUG_RE.test(ok), ok);
  for (const bad of ["", "-a", "A", "a_b", "a b", "a/b", "../x", "a.b", "a`b", "a-->b"]) assert.equal(SLUG_RE.test(bad), false, bad);
});
