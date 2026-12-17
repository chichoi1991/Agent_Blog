#!/usr/bin/env node
// catblog-sync/validate.mjs — 게시 전 검증 게이트 (의존성 없음, Node 18+)
//
//   node tools/catblog-sync/validate.mjs --slug <slug>                      # 리포의 ko/en 챕터 + incoming/<slug>.md 로 검증
//   node tools/catblog-sync/validate.mjs --slug <slug> --ko a.md --en b.md --source s.md [--legacy] [--json]
// 종료코드: 0 = 통과(경고는 있을 수 있음) · 1 = 오류 1건 이상 · 2 = 사용법 오류
// 번역 품질을 판정하지는 않는다. "구조가 깨지거나 위험한 글이 master 로 가지 못하게" 막는 결정적 게이트다.
//
// 보안 모델: 이 사이트의 템플릿은 front matter 값(title·short_title·description·source_author·image)을 이스케이프 없이 출력하고
// short_title 은 사이드바로 모든 페이지에 나간다. 그래서 글 1편이 곧 사이트(같은 origin 의 다른 프로젝트 페이지 포함) 전체의 스크립트 실행 경로가 될 수 있다.
//   - front matter: lib/frontmatter.mjs 의 엄격 파서(한 줄 key: "값" 만) + 허용 키 + 값 문자 제한.
//   - 본문 HTML: 정규식이 아니라 HTML 토크나이저(lib/html.mjs)·마크다운 스캐너(lib/bodyscan.mjs)로 요소·속성을 읽고 허용목록(lib/policy.mjs)으로 판정.
//   - URL: 문자 참조 해제·제어문자 제거 후 https·mailto·상대·# 만 허용. 이미지는 로컬 /assets/catblog/<slug>/ 만(외부 이미지 금지).
//   - legacy(이미 게시된 글의 회귀 점검용)에서는 구조 문제(알 수 없는 요소·태그 짝)를 경고로 낮추고 <video>·SVG 에셋을 허용한다. 보안 규칙은 동일하게 오류다.

import { readFileSync, existsSync, lstatSync, readdirSync, openSync, readSync, closeSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { ROOT, SYNC_DIR, SITE_POSTS, parseFrontMatter, findChapter, readJson, ymd, isMain, siteBaseurl } from "./lib/util.mjs";
import { parseFrontMatterStrict } from "./lib/frontmatter.mjs";
import { scanBody } from "./lib/bodyscan.mjs";
import { liquidView } from "./lib/liquid.mjs";
import { tagIssues, linkDestIssue, imageDestIssue, localAssetFile, liquidAssetSource } from "./lib/policy.mjs";
import { assetIssue, SLUG_RE } from "./lib/assets.mjs";

const REQUIRED = ["layout", "title", "short_title", "description", "date", "order", "category", "source_url", "source_author", "source_published", "source_blog", "canonical_url"];
const MUST_MATCH = ["order", "category", "date", "source_url", "source_author", "source_published", "source_blog", "canonical_url"];
// 사이트 동작을 바꾸는 키(permalink·published·redirect_from·sitemap 등)를 막기 위한 허용목록. 현재 게시본 60개가 쓰는 키와 같다(+ source_sha).
const ALLOWED_KEYS = new Set([...REQUIRED, "lang", "image", "source_sha"]);
const SOURCE_BLOG = "The Custom Engine (Microsoft Copilot Studio CAT)";
const AUTHOR_RE = /^[\p{L}\p{N}\p{M} ._'’,&-]{1,200}$/u;
const LIMITS = { minBytes: 800, maxBytes: 200 * 1024, imageWarn: 5 * 1024 * 1024, imageMax: 15 * 1024 * 1024, maxImages: 60 };
// legacy 에서 경고로 낮추는 스캐너 문제(구조·렌더 품질). 그 밖(주석·kramdown 구문·수식·태그 미종결·펜스 형식 등)은 legacy 에서도 오류.
const SOFT_SCAN = new Set(["mismatched-end", "unclosed-element", "fence-in-raw", "fence-dedent", "void-end-tag", "self-closing", "fence-no-blank", "md-block-inline"]);
const SECRETS = [
  [/ghp_[A-Za-z0-9]{30,}/, "GitHub PAT"], [/github_pat_[A-Za-z0-9_]{30,}/, "GitHub fine-grained PAT"],
  [/gh[ousr]_[A-Za-z0-9]{30,}/, "GitHub token"], [/AKIA[0-9A-Z]{16}/, "AWS access key"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "private key"], [/xox[baprs]-[A-Za-z0-9-]{10,}/, "Slack token"],
  [/\bsk-[A-Za-z0-9]{32,}/, "API key (sk-)"], [/AccountKey=[A-Za-z0-9+\/=]{20,}/, "Azure storage key"],
  [/eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/, "JWT"],
  [/[?&]sig=[A-Za-z0-9%+\/=]{20,}/, "Azure SAS/서명 URL(sig=)"], [/(?:DefaultEndpointsProtocol|SharedAccessSignature)=[^;\s]{10,}/, "Azure 연결 문자열"],
  [/https:\/\/hooks\.slack\.com\/services\/T[A-Za-z0-9]+\/B[A-Za-z0-9]+\/[A-Za-z0-9]+/, "Slack 웹훅 URL"], [/https:\/\/[a-z0-9.-]+\.webhook\.office\.com\/webhookb2\/[A-Za-z0-9@-]{20,}/, "Teams 웹훅 URL"],
];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const HANGUL = /[\uAC00-\uD7A3]/g;
const LATIN = /[A-Za-z]/g;

// 펜스 코드블록과 본문(prose)을 분리한다(통계·언어 비율용). 보안 판정은 lib/bodyscan.mjs 가 한다.
export function splitBody(body) {
  const prose = [], fences = [];
  let open = null, cur = null;
  for (const line of String(body).split(/\r?\n/)) {
    if (!open) {
      const m = line.match(/^\s{0,3}(`{3,}|~{3,})\s*([^`]*)$/);
      if (m) { open = { ch: m[1][0], len: m[1].length }; cur = { lang: (m[2] || "").trim().split(/\s+/)[0] || "", lines: [] }; continue; }
      prose.push(line);
    } else {
      const c = line.match(/^\s{0,3}(`{3,}|~{3,})\s*$/);
      if (c && c[1][0] === open.ch && c[1].length >= open.len) { fences.push({ lang: cur.lang, content: cur.lines.join("\n") }); open = null; cur = null; continue; }
      cur.lines.push(line);
    }
  }
  return { prose: prose.join("\n"), fences, unbalanced: !!open };
}

const headings = (prose) => (prose.match(/^#{2,4}\s+\S/gm) || []).length;
const urlsOf = (s) => new Set((s.match(/https?:\/\/[^\s)>\]"'`<]+/g) || []).map((u) => u.replace(/[.,;:!?]+$/, "")));
const norm = (s) => s.replace(/\s+/g, " ").trim();
// 언어 비율 통계용 정제. 입력이 PR 유래라 정규식이 제곱 시간이 되지 않도록 모든 수량자에 상한을 둔다(닫는 문자가 없는 반복 입력으로 게이트가 지연되는 것을 방지).
function textForRatio(prose) {
  return prose.replace(/`[^`]{0,300}`/g, " ").replace(/https?:\/\/\S+/g, " ").replace(/<[^<>]{1,300}>/g, " ").replace(/\]\([^)]{0,300}\)/g, "]").replace(/\{\{[^}]{0,300}\}\}|\{%[^%]{0,300}%\}/g, " ");
}
const count = (s, re) => (s.match(re) || []).length;
const head16 = (p) => { const fd = openSync(p, "r"); try { const b = Buffer.alloc(16); const n = readSync(fd, b, 0, 16, 0); return b.subarray(0, n); } finally { closeSync(fd); } };

export function validatePost({ slug, koText, enText, srcText, item, root = ROOT, legacy = false }) {
  const errors = [], warnings = [], stats = {};
  // PR 유래 입력이 오류·경고를 무한정 만들지 못하게 상한을 둔다(첫 300건 + 생략 표시 1건).
  const cap = (arr, m) => { if (arr.length < 300) arr.push(m); else if (arr.length === 300) arr.push("…(너무 많아 이후 생략)"); };
  const E = (m) => cap(errors, m), W = (m) => cap(warnings, m);
  if (!SLUG_RE.test(String(slug))) { E(`slug 형식 오류(영소문자·숫자·하이픈, 첫 글자 영숫자): ${JSON.stringify(String(slug).slice(0, 60))}`); return { ok: false, errors, warnings, stats }; }
  const P2 = {};
  for (const [lab, text] of [["ko", koText], ["en", enText]]) {
    const P = parseFrontMatterStrict(text);
    if (!P) { E(`[${lab}] front matter 를 파싱할 수 없음(첫 줄 --- 와 닫는 --- 줄이 필요)`); continue; }
    for (const e of P.errors) E(`[${lab}] front matter ${e.line}행: ${e.msg}`);
    P2[lab] = P;
  }
  if (!P2.ko || !P2.en) return { ok: false, errors, warnings, stats };
  const ko = P2.ko, en = P2.en;
  const src = srcText ? parseFrontMatter(srcText) : null; // 업스트림 원문(우리 콘텐츠가 아님) — 날짜·저자·본문 통계에만 쓴다
  const expectUrl = `${SITE_POSTS}${slug}/`;

  // 1) 프론트매터 스키마 + ko/en 일치 + 출처
  for (const [lab, P] of [["ko", ko], ["en", en]]) {
    for (const k of REQUIRED) if (!P.fm[k]) E(`[${lab}] front matter '${k}' 누락`);
    for (const k of P.keys) if (!ALLOWED_KEYS.has(k)) E(`[${lab}] 허용되지 않은 front matter 키: ${k}`);
    // 템플릿이 값을 이스케이프 없이 출력하므로 HTML·Liquid 문자를 모든 값에서 막는다.
    for (const [k, v] of Object.entries(P.fm)) if (/[<>]|\{\{|\{%/.test(v)) E(`[${lab}] front matter '${k}' 에 HTML 문자(<, >)·Liquid({{, {%) 금지 — 템플릿이 이스케이프 없이 출력함`);
    if (P.fm.source_sha && !/^[0-9a-f]{40}$/.test(P.fm.source_sha)) E(`[${lab}] source_sha 는 40자리 hex`);
    if (P.fm.source_author && !AUTHOR_RE.test(P.fm.source_author)) E(`[${lab}] source_author 는 문자·숫자·공백·. _ ' ’ , & - 만 허용(200자 이내): ${JSON.stringify(P.fm.source_author.slice(0, 60))}`);
    if (P.fm.image) {
      const mm = P.fm.image.match(new RegExp(`^/assets/catblog/${esc(slug)}/([A-Za-z0-9](?:(?!\\.\\.)[A-Za-z0-9._-])*)$`));
      if (!mm) E(`[${lab}] image 는 /assets/catblog/${slug}/<파일> 형식의 한 줄 문자열이어야 함: ${P.fm.image.slice(0, 80)}`);
      else if (!existsSync(join(root, "assets", "catblog", slug, mm[1]))) E(`[${lab}] image 파일 없음: assets/catblog/${slug}/${mm[1]}`);
    }
    if (P.fm.layout && P.fm.layout !== "chapter") E(`[${lab}] layout 은 chapter 여야 함`);
    if (P.fm.category && P.fm.category !== "catblog") E(`[${lab}] category 는 catblog 여야 함`);
    for (const k of ["date", "source_published"]) if (P.fm[k] && !/^\d{4}-\d{2}-\d{2}$/.test(P.fm[k])) E(`[${lab}] ${k} 형식은 YYYY-MM-DD`);
    if (P.fm.order && !/^\d+$/.test(P.fm.order)) E(`[${lab}] order 는 따옴표 없는 정수`);
    if ((P.fm.title || "").length > 200) E(`[${lab}] title 이 200자 초과`);
    if ((P.fm.description || "").length > 400) E(`[${lab}] description 이 400자 초과`);
    if ((P.fm.short_title || "").length > 70) W(`[${lab}] short_title 이 70자 초과`);
    if (P.fm.source_url && P.fm.source_url !== expectUrl) E(`[${lab}] source_url 은 ${expectUrl} 여야 함`);
    if (P.fm.canonical_url && P.fm.canonical_url !== expectUrl) E(`[${lab}] canonical_url 은 ${expectUrl} 여야 함`);
    if (P.fm.source_blog && P.fm.source_blog !== SOURCE_BLOG) E(`[${lab}] source_blog 는 "${SOURCE_BLOG}" 여야 함`);
  }
  if (en.fm.lang !== "en") E("[en] lang: en 누락");
  if (ko.fm.lang && ko.fm.lang !== "ko") E("[ko] lang 은 ko 이거나 생략");
  for (const k of MUST_MATCH) if ((ko.fm[k] ?? "") !== (en.fm[k] ?? "")) E(`ko/en '${k}' 불일치: "${ko.fm[k]}" ≠ "${en.fm[k]}"`);
  if (ko.fm.date && ko.fm.source_published && ko.fm.date !== ko.fm.source_published) E("date 는 source_published 와 같아야 함");
  if (ko.fm.date && ko.fm.date > new Date(Date.now() + 86400000).toISOString().slice(0, 10)) E("date 가 미래임");
  if (!legacy && ko.fm.source_published && ko.fm.order !== ko.fm.source_published.replace(/-/g, "")) E("order 는 source_published 의 숫자 8자리(YYYYMMDD)여야 함");
  const srcPub = src ? ymd(src.fm.date) : item ? item.source_published : "";
  if (srcPub && ko.fm.source_published && ko.fm.source_published !== srcPub && !(item && ko.fm.source_published === item.source_published)) E(`source_published(${ko.fm.source_published}) ≠ 원문 date(${srcPub})`);
  const srcAuthor = (src && src.fm.author) || (item && item.source_author) || "";
  if (srcAuthor && ko.fm.source_author && ko.fm.source_author.toLowerCase() !== srcAuthor.toLowerCase()) W(`source_author(${ko.fm.source_author}) ≠ 원문 author(${srcAuthor})`);
  if (item && item.source_sha && ko.fm.source_sha && ko.fm.source_sha !== item.source_sha) E("source_sha 가 staged 원문 sha 와 다름");

  // 2) 출처 콜아웃(본문 최상단)
  const head = (P) => P.body.trimStart().slice(0, 900);
  for (const [lab, P, label] of [["ko", ko, /원문 번역 게시물/], ["en", en, /(Translated|Original) article|adapted republication/i]]) {
    const h = head(P);
    if (!h.includes(expectUrl)) E(`[${lab}] 본문 최상단 출처 콜아웃에 원문 링크(${expectUrl})가 필요`);
    if (P.fm.source_author && !h.includes(P.fm.source_author)) E(`[${lab}] 본문 최상단 출처 콜아웃에 원저자(${P.fm.source_author}) 표기가 필요`);
    if (!/class="info-box/.test(h)) W(`[${lab}] 출처 콜아웃이 info-box 형식이 아님`);
    if (!label.test(h)) W(`[${lab}] 출처 콜아웃 표준 문구 아님`);
  }

  // 3) 본문 구조·안전·이미지·링크
  const parts = {};
  const baseurl = siteBaseurl(root);
  for (const [lab, P, text] of [["ko", ko, koText], ["en", en, enText]]) {
    const bytes = Buffer.byteLength(text);
    if (bytes < LIMITS.minBytes) E(`[${lab}] 파일이 너무 작음(${bytes}B) — 잘렸을 가능성`);
    if (bytes > LIMITS.maxBytes) E(`[${lab}] 파일이 너무 큼(${bytes}B)`);
    const sp = splitBody(P.body);
    parts[lab] = sp;
    const at = (ln) => P.bodyStartLine + ln - 1;
    // 줄 끝·제어 문자: kramdown 은 줄 끝을 \n 으로 정규화하지만 스캐너는 \r\n·\n 만 줄바꿈으로 읽는다(단독 CR 은 해석이 갈림). NUL·제어 문자는 파서마다 다르게 다뤄진다.
    if (/\r(?!\n)/.test(text)) E(`[${lab}] 단독 CR(\r) 줄바꿈 금지 — LF 또는 CRLF 만 사용`);
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) E(`[${lab}] 제어 문자(NUL·ESC 등) 금지`);

    // Liquid: 허용 구문은 {% raw %}…{% endraw %} 와 로컬 에셋 {{ '…' | relative_url }} 뿐(Jekyll 빌드 깨짐·주입 방지). 코드펜스 안도 Liquid 는 평가되므로 본문 전체를 본다.
    // 스캐너에는 Liquid 처리 뒤의 텍스트(raw 태그 삭제·에셋 표현 펼침)를 넣는다 — kramdown 이 실제로 보는 것과 같아야 한다(lib/liquid.mjs).
    const lv = liquidView(P.body, slug, baseurl);
    if (lv.leftover) E(`[${lab}] 허용되지 않은 Liquid 구문 — ${JSON.stringify(lv.leftover.snippet)} ({% raw %} 로 감싸거나 제거. 공백 제어({%- -%})도 금지. 이미지는 {{ '/assets/catblog/${slug}/<파일>' | relative_url }} 만 허용)`);
    if (lv.rawHazard) E(`[${lab}] {% raw %} 안에 {% endraw … %} 변형이 있음(${JSON.stringify(lv.rawHazard)}) — Liquid 는 그 자리에서 raw 를 끝내므로 검증과 렌더가 어긋남`);
    if (count(P.body, /\{%\s*raw\s*%\}/g) !== count(P.body, /\{%\s*endraw\s*%\}/g)) E(`[${lab}] {% raw %}/{% endraw %} 짝이 맞지 않음`);
    const L = (ln) => at(lv.srcLine(ln)); // 스캐너의 줄 번호(Liquid 처리 뒤) → 원문 줄 번호

    // HTML·마크다운 구문(토크나이저 기반): 요소·속성·URL·style·kramdown 전용 구문
    const sc = scanBody(lv.text, { legacy });
    for (const is of sc.issues) (legacy && SOFT_SCAN.has(is.code) ? W : E)(`[${lab}] ${L(is.line)}행: ${is.msg}`);
    const imgs = [];
    for (const t of sc.tags) {
      const r = tagIssues(t, { slug, legacy, baseurl });
      for (const m of r.errors) E(`[${lab}] ${L(t.line)}행: ${m}`);
      for (const m of r.warnings) W(`[${lab}] ${L(t.line)}행: ${m}`);
      if (t.name === "img") { const f = localAssetFile(t.attrs.find((a) => a.name === "src")?.value, slug, baseurl); if (f) imgs.push(f); }
    }
    for (const l of sc.links) {
      const why = l.image ? imageDestIssue(l.url, slug, baseurl) : linkDestIssue(l.url, slug, baseurl);
      if (why) E(`[${lab}] ${L(l.line)}행: ${l.image ? "" : "링크 "}${why}`);
      else if (l.image) imgs.push(localAssetFile(l.url, slug, baseurl));
    }
    for (const d of sc.refDefs) { const why = linkDestIssue(d.url, slug, baseurl); if (why) E(`[${lab}] ${L(d.line)}행: 링크 정의 ${why}`); }
    parts[lab].imgs = imgs;
    for (const f of imgs) if (!existsSync(join(root, "assets", "catblog", slug, f))) E(`[${lab}] 이미지 파일 없음: assets/catblog/${slug}/${f}`);
    if (sp.fences.some((f) => /^mermaid$/i.test(f.lang))) W(`[${lab}] mermaid 코드블록 — 이 사이트에는 mermaid 렌더러가 없음(\`\`\`text ASCII 도식 또는 표로 대체 권장)`);
    // 링크 언어 접두사
    for (const l of sc.links) {
      if (l.image) continue;
      if (lab === "en" && /^\/chapters\//.test(l.url)) E(`[${lab}] ${L(l.line)}행: 내부 링크에 /en 접두사 필요: ${l.url}`);
      if (lab === "ko" && /^\/en\//.test(l.url)) E(`[${lab}] ${L(l.line)}행: 한국어판 내부 링크가 /en 을 가리킴: ${l.url}`);
    }
    // 시크릿
    for (const [re, name] of SECRETS) if (re.test(text)) E(`[${lab}] 시크릿 패턴 감지(${name})`);
    stats[lab] = { bytes, headings: headings(sp.prose), fences: sp.fences.length, images: imgs.length };
  }

  // 4) ko/en 구조 대칭
  if (stats.ko.fences !== stats.en.fences) E(`ko/en 코드블록 수 불일치(${stats.ko.fences} vs ${stats.en.fences})`);
  if (Math.abs(stats.ko.headings - stats.en.headings) > Math.max(1, Math.round(stats.en.headings * 0.1))) E(`ko/en 제목 수 불일치(${stats.ko.headings} vs ${stats.en.headings})`);
  if (stats.ko.images !== stats.en.images) E(`ko/en 이미지 수 불일치(${stats.ko.images} vs ${stats.en.images})`);

  // 5) 언어 비율
  const koTxt = textForRatio(parts.ko.prose), enTxt = textForRatio(parts.en.prose);
  const kh = count(koTxt, HANGUL), kl = count(koTxt, LATIN);
  stats.ko.hangulRatio = +(kh / Math.max(1, kh + kl)).toFixed(2);
  if (stats.ko.hangulRatio < 0.2) E(`[ko] 한글 비율 ${stats.ko.hangulRatio} < 0.2 — 번역되지 않았을 가능성`);
  if (count(enTxt, HANGUL) > 3) E("[en] 영문판에 한글이 포함됨");
  const paras = parts.ko.prose.split(/\n\s*\n/).map((p) => p.trim()).filter((p) => p && !/^(\||<|!\[|#|\{|>)/.test(p));
  const bad = paras.filter((p) => count(textForRatio(p), LATIN) >= 120 && count(p, HANGUL) === 0);
  stats.ko.untranslatedParas = bad.length;
  if (paras.length >= 5 && bad.length / paras.length > 0.3) E(`[ko] 번역되지 않은 영문 문단 비율 ${bad.length}/${paras.length}`);
  else if (bad.length) W(`[ko] 영문 그대로인 문단 ${bad.length}건`);
  const ratio = parts.ko.prose.length / Math.max(1, parts.en.prose.length);
  stats.koEnLenRatio = +ratio.toFixed(2);
  if (ratio < 0.3 || ratio > 1.3) E(`ko/en 길이 비율 ${stats.koEnLenRatio} — 누락/중복 의심`);

  // 6) 원문 대비 충실도(원문이 주어졌을 때)
  if (src) {
    const ss = splitBody(src.body);
    const srcFences = ss.fences.length; // mermaid → ASCII 대체 때문에 전체 펜스 수로 비교(±15%)
    const mer = ss.fences.filter((f) => /^mermaid$/i.test(f.lang)).length;
    stats.src = { headings: headings(ss.prose), fences: srcFences, mermaid: mer, chars: ss.prose.length };
    if (stats.en.fences < Math.floor(srcFences * 0.7)) E(`원문 코드블록 ${srcFences}개(mermaid 포함)보다 게시본 ${stats.en.fences}개로 30% 넘게 적음 — 누락 의심(mermaid 는 \`\`\`text 코드블록의 ASCII 도식으로 대체)`);
    if (Math.abs(stats.en.headings - stats.src.headings) > Math.max(1, Math.round(stats.src.headings * 0.1))) E(`원문 제목 수 ${stats.src.headings} ≠ 게시본 ${stats.en.headings}`);
    const enRatio = parts.en.prose.length / Math.max(1, ss.prose.length);
    stats.enSrcLenRatio = +enRatio.toFixed(2);
    if (enRatio < 0.6 || enRatio > 1.6) E(`영문판/원문 길이 비율 ${stats.enSrcLenRatio} — 요약·누락·중복 의심`);
    const su = [...urlsOf(ss.prose)].filter((u) => !/\/assets\//.test(u));
    if (su.length >= 3) {
      const nu = (u) => u.replace(/#.*$/, "").replace(/\/+$/, "");
      const has = (txt, u) => txt.includes(u) || txt.includes(nu(u));
      const keepKo = su.filter((u) => has(koText, u)).length / su.length, keepEn = su.filter((u) => has(enText, u)).length / su.length;
      stats.urlRetention = { ko: +keepKo.toFixed(2), en: +keepEn.toFixed(2), n: su.length };
      if (keepKo < 0.5 || keepEn < 0.5) W(`원문 URL 보존율 낮음 ko=${stats.urlRetention.ko} en=${stats.urlRetention.en} (n=${su.length})`);
    }
    const srcCode = ss.fences.filter((f) => !/^mermaid$/i.test(f.lang)).map((f) => norm(f.content)).filter(Boolean);
    if (srcCode.length) {
      const enCode = new Set(parts.en.fences.map((f) => norm(f.content)));
      const same = srcCode.filter((c) => enCode.has(c)).length / srcCode.length;
      stats.codeIdentical = { en: +same.toFixed(2) };
      if (same < 0.8) W(`[en] 원문과 동일한 코드블록 비율 ${stats.codeIdentical.en}`);
    }
    if (item && Array.isArray(item.images)) {
      for (const im of item.images) {
        const f = String(im.local).split("/").pop();
        if (!koText.includes(f) || !enText.includes(f)) W(`원문 이미지 ${f} 가 ko/en 본문에 모두 있지 않음`);
      }
    }
  }

  // 7) 에셋(이미지): 파일명·확장자·실제 형식(매직 바이트)·크기·정규 파일 여부. 에셋은 PR 게이트 없이 배포되므로 여기서도 다시 확인한다.
  const aDir = join(root, "assets", "catblog", slug);
  if (existsSync(aDir)) {
    const files = readdirSync(aDir);
    if (files.length > LIMITS.maxImages) E(`이미지 ${files.length}개 > ${LIMITS.maxImages}`);
    for (const f of files) {
      const fp = join(aDir, f), st = lstatSync(fp);
      if (!st.isFile()) { E(`정규 파일이 아닌 에셋(디렉터리·심볼릭 링크 등): assets/catblog/${slug}/${f}`); continue; }
      if (st.size > LIMITS.imageMax) E(`이미지 ${f} 가 ${Math.round(st.size / 1048576)}MB > 15MB`);
      else if (st.size > LIMITS.imageWarn) W(`이미지 ${f} 가 ${Math.round(st.size / 1048576)}MB`);
      const why = assetIssue(f, head16(fp));
      if (why) (legacy && why.startsWith("SVG") ? W : E)(`assets/catblog/${slug}/${f}: ${why}`);
    }
  }
  return { ok: errors.length === 0, errors, warnings, stats };
}

// ---- CLI ----
if (isMain(import.meta.url)) {
  const { values: a } = parseArgs({ options: { slug: { type: "string" }, ko: { type: "string" }, en: { type: "string" }, source: { type: "string" }, legacy: { type: "boolean", default: false }, json: { type: "boolean", default: false } } });
  if (!a.slug) { console.error("사용법: validate.mjs --slug <slug> [--ko f --en f --source f] [--legacy] [--json]"); process.exit(2); }
  const koPath = a.ko || findChapter(join(ROOT, "_chapters"), a.slug);
  const enPath = a.en || findChapter(join(ROOT, "_chapters_en"), a.slug);
  const srcPath = a.source || join(SYNC_DIR, "incoming", `${a.slug}.md`);
  if (!koPath || !enPath || !existsSync(koPath) || !existsSync(enPath)) { console.error(`ko/en 챕터를 찾지 못함: ${koPath} / ${enPath}`); process.exit(1); }
  const manifest = readJson(join(SYNC_DIR, "incoming", "_manifest.json"), { items: [] });
  const r = validatePost({
    slug: a.slug, koText: readFileSync(koPath, "utf8"), enText: readFileSync(enPath, "utf8"),
    srcText: existsSync(srcPath) ? readFileSync(srcPath, "utf8") : null,
    item: (manifest.items || []).find((i) => i.slug === a.slug), legacy: a.legacy,
  });
  if (a.json) console.log(JSON.stringify(r, null, 2));
  else {
    for (const e of r.errors) console.log(`ERROR ${e}`);
    for (const w of r.warnings) console.log(`WARN  ${w}`);
    console.log(`${r.ok ? "PASS" : "FAIL"} ${a.slug} ${JSON.stringify(r.stats)}`);
  }
  process.exit(r.ok ? 0 : 1);
}
