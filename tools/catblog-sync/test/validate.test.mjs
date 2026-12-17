// tools/catblog-sync/test/validate.test.mjs — node --test tools/catblog-sync/test
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
test("script/iframe 거부", () => { assert.ok(has(ok({ ko: "<script>alert(1)</script>" }), "<script> 요소 금지")); assert.ok(has(ok({ en: "<iframe src=x></iframe>" }), "<iframe> 요소 금지")); });
test("허용되지 않은 on* 핸들러 거부", () => assert.ok(has(ok({ ko: '<img src="x" onerror="alert(1)">' }), "onerror")));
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

// ---- 정리(2026-12-17) 중 발견된 배포 결함 + 보안 규칙 ----
const withExtra = (extra) => ({ koText: fm("ko", extra) + koBody(), enText: fm("en", extra) + enBody() });
const tmpRoot = () => { const r = mkdtempSync(join(tmpdir(), "catblog-vt-")); mkdirSync(join(r, "assets", "catblog", slug), { recursive: true }); writeFileSync(join(r, "assets", "catblog", slug, "header.png"), Buffer.from("89504e470d0a1a0a", "hex")); return r; };
test("중첩 image 매핑은 거부, autofix 가 한 줄 문자열로 바꾸고 통과", () => {
  const root = tmpRoot();
  const nested = withExtra(`image:\n  path: "/assets/catblog/${slug}/header.png"\n  alt: "헤더"\n`);
  assert.ok(has(validatePost({ slug, ...nested, root }), "아래 줄에 이어짐"));
  const f = autofix({ ...nested, publishedYmd: "2026-12-16", slug, root });
  assert.ok(f.changes.some((c) => c.includes("image")));
  assert.match(f.koText, new RegExp(`^image: "/assets/catblog/${slug}/header\\.png"$`, "m"));
  assert.equal(validatePost({ slug, koText: f.koText, enText: f.enText, root }).ok, true);
  assert.equal(autofix({ koText: f.koText, enText: f.enText, publishedYmd: "2026-12-16", slug, root }).changes.length, 0); // 멱등
});
test("<video> 는 거부(영상은 일반 링크), autofix 가 링크로 바꾸는 제안을 하고 통과", () => {
  const video = `\n<video controls poster="https://x.example/p.jpg">\n  <source src="https://x.example/a.mp4" type="video/mp4">\n  <a href="https://x.example/a.mp4">video</a>\n</video>\n`;
  const r = ok({ ko: video, en: video });
  assert.ok(has(r, "<video> 요소 금지")); assert.ok(has(r, "<source> 요소 금지"));
  const f = autofix({ koText: fm("ko") + koBody(video), enText: fm("en") + enBody(video), publishedYmd: "2026-12-16" });
  assert.match(f.koText, /\[영상 보기\]\(https:\/\/x\.example\/a\.mp4\)/); assert.match(f.enText, /\[Watch the video\]\(https:\/\/x\.example\/a\.mp4\)/);
  assert.doesNotMatch(f.koText, /<video|<source/);
  assert.ok(f.hints.some((h) => h.includes("[ko]") && h.includes("영상 요소는 허용되지 않음")));
  assert.equal(validatePost({ slug, koText: f.koText, enText: f.enText, root: "/x" }).ok, true);
});
test("허용되지 않은 front matter 키(permalink)와 YAML 인용 오류 거부", () => {
  assert.ok(has(validatePost({ slug, ...withExtra("permalink: /index.html\n"), root: "/x" }), "허용되지 않은 front matter 키: permalink"));
  const bad = (fm("ko") + koBody()).replace('title: "T"', "title: Copilot Studio: 안내");
  assert.ok(has(validatePost({ slug, koText: bad, enText: fm("en") + enBody(), root: "/x" }), "큰따옴표로 감싸야 함"));
});
test("엔티티로 가린 javascript: URL 거부", () => {
  assert.ok(has(ok({ ko: '\n<a href="java&#115;cript&colon;alert(1)">x</a>\n' }), "javascript:"));
});
test("영문 표준 고지문(adapted republication)은 경고 없이 통과", () => {
  const std = (fm("en") + enBody()).replace(/<div class="info-box note" markdown="1">[\s\S]*?<\/div>/, `<div class="info-box note" markdown="1">\nThis is an adapted republication of [T](${url}) by someone on [The Custom Engine](https://microsoft.github.io/mcscatblog/) (2026-12-16), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The original wording takes precedence.\n</div>`);
  const r = validatePost({ slug, koText: fm("ko") + koBody(), enText: std, root: "/x" });
  assert.equal(r.ok, true, r.errors.join("\n"));
  assert.equal(r.warnings.some((w) => w.includes("표준 문구")), false);
});
test("autofix 는 $& $' 같은 치환 패턴이 든 front matter 를 훼손하지 않는다", () => {
  const ko = (fm("ko") + koBody()).replace('description: "D"', () => `description: "Costs $& and $' here"`).replace(/^date:.*\n/m, "");
  const f = autofix({ koText: ko, enText: fm("en") + enBody(), publishedYmd: "2026-12-16" });
  assert.ok(f.koText.includes(`description: "Costs $& and $' here"`));
  assert.equal((f.koText.match(/^layout:/gm) || []).length, 1);
});
