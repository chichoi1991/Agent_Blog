// tools/catblog-sync/test/validate.test.mjs — node --test tools/catblog-sync/test
import test from "node:test";
import assert from "node:assert/strict";
import { validatePost } from "../validate.mjs";
import { autofix } from "../autofix.mjs";

const slug = "demo-post", url = `https://microsoft.github.io/mcscatblog/posts/${slug}/`;
const fm = (lang, extra = "") => `---\nlayout: "chapter"\n${lang === "en" ? "lang: en\n" : ""}date: 2026-12-16\ntitle: "T"\nshort_title: "S"\ndescription: "D"\norder: 20261216\ncategory: "catblog"\nsource_url: "${url}"\nsource_author: "someone"\nsource_published: "2026-12-16"\nsource_blog: "The Custom Engine (Microsoft Copilot Studio CAT)"\ncanonical_url: "${url}"\n${extra}---\n`;
const koBody = (x = "") => `\n<div class="info-box note" markdown="1">\n**원문 번역 게시물** — [원문](${url}) someone\n</div>\n\n## 소개\n\n${"이 글은 에이전트의 동작 방식을 한국어로 자세히 설명합니다. ".repeat(14)}\n\n\`\`\`json\n{ "a": 1 }\n\`\`\`\n${x}`;
const enBody = (x = "") => `\n<div class="info-box note" markdown="1">\n**Translated article** — [Original](${url}) by someone\n</div>\n\n## Intro\n\n${"This article explains in detail how the agent works in English. ".repeat(14)}\n\n\`\`\`json\n{ "a": 1 }\n\`\`\`\n${x}`;
const ok = (o = {}) => validatePost({ slug, koText: fm("ko") + koBody(o.ko), enText: fm("en") + enBody(o.en), root: "/nonexistent", ...o.args });
const has = (r, s) => r.errors.some((e) => e.includes(s));

test("정상 글은 통과", () => assert.equal(ok().ok, true, ok().errors.join("\n")));
test("date 누락은 거부, autofix 가 채움", () => {
  const ko = (fm("ko") + koBody()).replace(/^date:.*\n/m, ""), en = (fm("en") + enBody()).replace(/^date:.*\n/m, "");
  assert.ok(has(validatePost({ slug, koText: ko, enText: en, root: "/x" }), "'date' 누락"));
  const f = autofix({ koText: ko, enText: en, publishedYmd: "2026-12-16" });
  assert.equal(validatePost({ slug, koText: f.koText, enText: f.enText, root: "/x" }).ok, true);
});
test("order 는 YYYYMMDD", () => assert.ok(has(validatePost({ slug, koText: (fm("ko") + koBody()).replace("order: 20261216", "order: 31"), enText: (fm("en") + enBody()).replace("order: 20261216", "order: 31"), root: "/x" }), "order")));
test("script/iframe 거부", () => { assert.ok(has(ok({ ko: "<script>alert(1)</script>" }), "HTML 태그")); assert.ok(has(ok({ en: "<iframe src=x></iframe>" }), "HTML 태그")); });
test("허용되지 않은 on* 핸들러 거부", () => assert.ok(has(ok({ ko: '<img src="x" onerror="alert(1)">' }), "이벤트 핸들러")));
test("닫히지 않은 코드펜스 거부", () => assert.ok(has(ok({ ko: "\n```js\nx" }), "코드펜스")));
test("Liquid 는 raw 밖에서 거부, raw 안은 허용", () => {
  assert.ok(has(ok({ ko: "\n{{ site.title }}\n" }), "Liquid"));
  assert.equal(has(ok({ ko: "\n{% raw %}{{ site.title }}{% endraw %}\n", en: "\n{% raw %}{{ site.title }}{% endraw %}\n" }), "Liquid"), false);
});
test("출처 링크·원저자 누락 거부", () => {
  const ko = (fm("ko") + koBody()).replaceAll(url, "https://example.com/");
  assert.ok(has(validatePost({ slug, koText: ko, enText: fm("en") + enBody(), root: "/x" }), "원문 링크"));
});
test("시크릿 패턴 거부", () => assert.ok(has(ok({ ko: "\nghp_" + "a".repeat(36) + "\n" }), "시크릿")));
test("영문판에 한글, 한국어판 미번역 거부", () => {
  assert.ok(has(ok({ en: "\n한글이 섞임\n" }), "한글이 포함"));
  const r = validatePost({ slug, koText: fm("ko") + enBody(), enText: fm("en") + enBody(), root: "/x" });
  assert.ok(has(r, "한글 비율"));
});
test("이미지 형식: relative_url 만 허용", () => assert.ok(has(ok({ ko: '\n<img src="/assets/catblog/demo-post/a.png">\n' }), "이미지")));
