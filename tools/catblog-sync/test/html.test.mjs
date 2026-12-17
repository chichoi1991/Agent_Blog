// tools/catblog-sync/test/html.test.mjs — HTML5 토크나이저 규칙과 URL 정규화(정규식이 놓치는 형태)
import test from "node:test";
import assert from "node:assert/strict";
import { parseTagAt, classifyUrl, linkUrlIssue, decodeCharRefs } from "../lib/html.mjs";

const tag = (s) => parseTagAt(s, 0);
const attrs = (s) => Object.fromEntries(tag(s).attrs.map((a) => [a.name, a.value]));

test("슬래시는 속성 구분자: <svg/onload=…>·<div/onclick=…>·<details/open/ontoggle=…>", () => {
  assert.deepEqual(Object.keys(attrs("<svg/onload=alert(1)>")), ["onload"]);
  assert.deepEqual(Object.keys(attrs("<div/onclick=alert(1)>")), ["onclick"]);
  assert.deepEqual(Object.keys(attrs("<details/open/ontoggle=alert(1)>")), ["open", "ontoggle"]);
});
test("따옴표 값 바로 뒤에서 곧바로 다음 속성이 시작된다(공백 불필요)", () => {
  assert.deepEqual(attrs('<img src="a"onerror="alert(1)" alt=x>'), { src: "a", onerror: "alert(1)", alt: "x" });
});
test("따옴표 없는 값은 `/` 에서 끝나지 않는다: <img src=x/onerror=…> 는 속성 하나", () => {
  assert.deepEqual(attrs("<img src=x/onerror=alert(1)>"), { src: "x/onerror=alert(1)" });
});
test("이름은 소문자화, 개행·탭 구분, 값 없는 속성, 자기닫힘", () => {
  const t = tag('<IMG\nSRC="a"\tLOADING=lazy HIDDEN />');
  assert.equal(t.name, "img"); assert.equal(t.selfClosing, true);
  assert.deepEqual(t.attrs, [{ name: "src", value: "a" }, { name: "loading", value: "lazy" }, { name: "hidden", value: null }]);
});
test("닫는 태그·주석·선언·처리 명령·비정상 `</ `·닫히지 않은 태그", () => {
  assert.equal(tag("</div >").kind, "end");
  for (const s of ["<!-- x -->", "<!-->", "<![CDATA[x]]>", "<!DOCTYPE html>", "<?php ?>", "</ x>", "</>"]) assert.equal(tag(s).kind, "special", s);
  assert.equal(tag('<a href="x').kind, "incomplete");
  assert.equal(tag("<a ").kind, "incomplete");
  assert.equal(tag("< a>").kind, "text"); assert.equal(tag("<3").kind, "text");
});
test("문자 참조 해제: 숫자(세미콜론 유무·0 채움·대문자 X)·&colon;·&Tab;·&NewLine;, 모르는 이름은 unknown", () => {
  assert.equal(decodeCharRefs("&#106;avascript&colon;").text, "javascript:");
  assert.equal(decodeCharRefs("&#106avascript").text, "javascript");
  assert.equal(decodeCharRefs("&#X6A;&#x0000061;").text, "ja");
  assert.equal(decodeCharRefs("a&Tab;b&NewLine;c").text, "a\tb\nc");
  assert.equal(decodeCharRefs("a&b=1&amp;c").unknown, false);
  assert.equal(decodeCharRefs("&fakeentity;").unknown, true);
  assert.equal(decodeCharRefs("&#0;").text, "\ufffd");
});
test("classifyUrl/linkUrlIssue: https·mailto·상대·# 만 통과", () => {
  for (const ok of ["https://a.example/x?y=1&z=2", "mailto:a@b.example", "#top", "/en/chapters/x/", "../x", "x/y", "", "  https://a.example"]) assert.equal(linkUrlIssue(ok), null, ok);
  for (const bad of ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "java\tscript:alert(1)", "java&#115;cript:alert(1)", "javascript&colon;alert(1)", "data:text/html;base64,AAAA", "vbscript:x", "http://a.example", "//evil.example", "\\\\evil.example", "/\\evil.example", "1abc:x", "ftp://a.example"]) assert.notEqual(linkUrlIssue(bad), null, bad);
  assert.equal(linkUrlIssue("https&colon;//ok.example"), null); // 문자 참조를 해제하면 https:// — 정상 URL
  assert.equal(classifyUrl("java\u0000script:x").scheme, "javascript");
  assert.equal(classifyUrl("\u200bjavascript:x").scheme, "javascript");
});
