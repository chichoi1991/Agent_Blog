#!/usr/bin/env node
// catblog-sync/check-render.mjs — 빌드 산출 HTML(_site)의 렌더 결과 불변식 검사 (의존성 없음, Node 18+)
//
//   node tools/catblog-sync/check-render.mjs --site _site --slug <slug> [--root .] [--report out.json] [--legacy]
// 종료코드: 0 = 통과 · 1 = 위반 있음 · 2 = 사용법 오류
// 소스 검증(validate.mjs)이 kramdown 해석 모델에 기대는 것과 달리, 실제로 만들어진 HTML 을 브라우저가 보는 형태로 다시 읽는다(lib/rendercheck.mjs).
//   - 새 글 챕터 페이지(ko·en): 본문 영역의 위험 요소·이벤트 핸들러·URL 스킴·style·요소 균형, 텍스트 전용 컨테이너, 그리고 제목·설명·게시 정보·사이드바 링크가
//     --root 의 front matter 값과 정확히 같은지(값이 컨테이너를 일찍 닫는 식의 주입을 드러냄)
//   - 목록 페이지(홈·/catblog/ 의 ko·en): 카드·사이드바 텍스트 컨테이너, 카드 이미지 URL, 새 글 카드의 제목·설명·저자 일치.
//     새 글의 카드·링크 안 위반만 이 글 탓이고 나머지(기존 글 쪽)는 보고서에 kind "other" 로 표시한다(게시 봇은 이를 PR 귀속이 아닌 기준선 문제로 다룬다)
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { checkChapterPage, checkListPageScoped } from "./lib/rendercheck.mjs";
import { SLUG_RE } from "./lib/assets.mjs";
import { parseFrontMatterStrict } from "./lib/frontmatter.mjs";
import { isMain } from "./lib/util.mjs";

// root 가 있으면 root 의 챕터 front matter 에서 기대 값을 읽는다(없거나 해석 실패는 위반).
export function checkSite({ site, slug, legacy = false, root = null }) {
  const issues = [], checked = [];
  const read = (rel) => { const p = join(site, rel); return existsSync(p) ? readFileSync(p, "utf8") : null; };
  const expectFor = (lang) => {
    if (!root) return null;
    const p = join(root, lang === "en" ? "_chapters_en" : "_chapters", `catblog-${slug}.md`);
    const P = existsSync(p) ? parseFrontMatterStrict(readFileSync(p, "utf8")) : null;
    if (!P || P.errors.length) { issues.push({ page: p, msg: "기대 값을 읽을 챕터 파일이 없거나 front matter 해석에 실패함" }); return null; }
    return { title: P.fm.title, description: P.fm.description, author: P.fm.source_author, date: P.fm.date, shortTitle: P.fm.short_title, slug, lang };
  };
  for (const [rel, label, lang] of [[`chapters/catblog-${slug}/index.html`, "ko 챕터", "ko"], [`en/chapters/catblog-${slug}/index.html`, "en 챕터", "en"]]) {
    const html = read(rel);
    if (html === null) { issues.push({ page: rel, msg: `${label} 페이지가 빌드되지 않음` }); continue; }
    checked.push(rel);
    for (const msg of checkChapterPage(html, { legacy, expect: expectFor(lang), slug })) issues.push({ page: rel, msg, ...(msg.startsWith("본문 영역(") ? { kind: "layout" } : {}) });
  }
  for (const [rel, lang] of [["index.html", "ko"], ["en/index.html", "en"], ["catblog/index.html", "ko"], ["en/catblog/index.html", "en"]]) {
    const html = read(rel);
    if (html === null) continue;
    checked.push(rel);
    const ex = root ? expectFor(lang) : null;
    // 목록 페이지에는 모든 글이 있다. 새 글의 카드·링크 안 위반만 이 글 탓(kind 없음)이고, 나머지는 기존 글 쪽(kind "other" — 게시 봇이 PR 을 탓하지 않고 보류한다).
    for (const { msg, scope } of checkListPageScoped(html, { expect: ex, slug, lang })) issues.push({ page: rel, msg, ...(scope === "other" ? { kind: "other" } : {}) });
  }
  return { ok: issues.length === 0, checked, issues };
}

if (isMain(import.meta.url)) {
  const { values: a } = parseArgs({ options: { site: { type: "string" }, slug: { type: "string" }, root: { type: "string" }, report: { type: "string" }, legacy: { type: "boolean", default: false } } });
  if (!a.site || !a.slug || !SLUG_RE.test(a.slug)) { console.error("사용법: check-render.mjs --site <_site> --slug <slug> [--root .] [--report out.json] [--legacy]"); process.exit(2); }
  const r = checkSite({ site: a.site, slug: a.slug, legacy: a.legacy, root: a.root ?? null });
  if (a.report) writeFileSync(a.report, JSON.stringify(r, null, 2) + "\n", "utf8");
  for (const i of r.issues) console.log(`::error::렌더 결과 위반${i.kind === "other" ? "(기존 글 쪽)" : ""} [${i.page}] ${i.msg.replace(/[\r\n]+/g, " ").slice(0, 300)}`);
  console.log(`${r.ok ? "PASS" : "FAIL"} check-render ${a.slug} — 검사한 페이지 ${r.checked.length}개, 위반 ${r.issues.length}건`);
  process.exit(r.ok ? 0 : 1);
}
