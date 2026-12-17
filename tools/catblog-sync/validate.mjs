#!/usr/bin/env node
// catblog-sync/validate.mjs — 게시 전 검증 게이트 (의존성 없음, Node 18+)
//
//   node tools/catblog-sync/validate.mjs --slug <slug>                      # 리포의 ko/en 챕터 + incoming/<slug>.md 로 검증
//   node tools/catblog-sync/validate.mjs --slug <slug> --ko a.md --en b.md --source s.md [--legacy] [--json]
// 종료코드: 0 = 통과(경고는 있을 수 있음) · 1 = 오류 1건 이상 · 2 = 사용법 오류
// 번역 품질을 판정하지는 않는다. "구조가 깨지거나 위험한 글이 master 로 가지 못하게" 막는 결정적 게이트다.

import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { join, extname } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { ROOT, SYNC_DIR, SITE_POSTS, parseFrontMatter, findChapter, readJson, ymd } from "./lib/util.mjs";

const REQUIRED = ["layout", "title", "short_title", "description", "date", "order", "category", "source_url", "source_author", "source_published", "source_blog", "canonical_url"];
const MUST_MATCH = ["order", "category", "date", "source_url", "source_author", "source_published", "source_blog", "canonical_url"];
// 사이트 동작을 바꾸는 키(permalink·published·redirect_from 등)를 막기 위한 허용목록. 현재 게시본 60개가 쓰는 키와 같다(+ source_sha).
const ALLOWED_KEYS = new Set([...REQUIRED, "lang", "image", "source_sha"]);
const LIMITS = { minBytes: 800, maxBytes: 200 * 1024, imageWarn: 5 * 1024 * 1024, imageMax: 15 * 1024 * 1024, maxImages: 60 };
const IMG_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".svg"]);
const SECRETS = [
  [/ghp_[A-Za-z0-9]{30,}/, "GitHub PAT"], [/github_pat_[A-Za-z0-9_]{30,}/, "GitHub fine-grained PAT"],
  [/gh[ousr]_[A-Za-z0-9]{30,}/, "GitHub token"], [/AKIA[0-9A-Z]{16}/, "AWS access key"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "private key"], [/xox[baprs]-[A-Za-z0-9-]{10,}/, "Slack token"],
  [/\bsk-[A-Za-z0-9]{32,}/, "API key (sk-)"], [/AccountKey=[A-Za-z0-9+\/=]{20,}/, "Azure storage key"],
  [/eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/, "JWT"],
];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const HANGUL = /[\uAC00-\uD7A3]/g;
const LATIN = /[A-Za-z]/g;

// 펜스 코드블록과 본문(prose)을 분리한다.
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
function textForRatio(prose) {
  return prose.replace(/`[^`]*`/g, " ").replace(/https?:\/\/\S+/g, " ").replace(/<[^>]+>/g, " ").replace(/\]\([^)]*\)/g, "]").replace(/\{\{[^}]*\}\}|\{%[^%]*%\}/g, " ");
}
const count = (s, re) => (s.match(re) || []).length;

// Jekyll(YAML)이 거부하는 흔한 인용 오류만 점검한다(따옴표 없는 값의 ': '·' #'·예약 문자, 닫히지 않은 따옴표).
function yamlScalarIssue(r) {
  if (r === "") return null;
  if (r[0] === '"') {
    if (r.length < 2 || !r.endsWith('"')) return "닫는 큰따옴표가 없음";
    return r.slice(1, -1).replace(/\\./g, "").includes('"') ? '큰따옴표 안의 큰따옴표는 \\" 로 이스케이프해야 함' : null;
  }
  if (r[0] === "'") {
    if (r.length < 2 || !r.endsWith("'")) return "닫는 작은따옴표가 없음";
    return r.slice(1, -1).replace(/''/g, "").includes("'") ? "작은따옴표 안의 작은따옴표는 '' 로 써야 함" : null;
  }
  if (/^[\[{*&!|>%@`]/.test(r) || /^[-?:](\s|$)/.test(r)) return `값이 '${r[0]}' 로 시작함 — 큰따옴표로 감싸기`;
  if (/:(\s|$)/.test(r)) return "따옴표 없는 값에 ': ' 가 있음 — 큰따옴표로 감싸기";
  if (/\s#/.test(r)) return "따옴표 없는 값에 ' #' 가 있음 — 큰따옴표로 감싸기";
  return null;
}
const decodeEntities = (s) => s
  .replace(/&#x([0-9a-f]+);?/gi, (_, h) => String.fromCodePoint(Math.min(parseInt(h, 16), 0x10ffff)))
  .replace(/&#(\d+);?/g, (_, d) => String.fromCodePoint(Math.min(Number(d), 0x10ffff)))
  .replace(/&(colon|tab|newline);?/gi, (_, n) => ({ colon: ":", tab: "\t", newline: "\n" })[n.toLowerCase()]);

export function validatePost({ slug, koText, enText, srcText, item, root = ROOT, legacy = false }) {
  const errors = [], warnings = [], stats = {};
  const E = (m) => errors.push(m), W = (m) => warnings.push(m);
  const ko = parseFrontMatter(koText), en = parseFrontMatter(enText);
  if (!ko) E("[ko] front matter 를 파싱할 수 없음");
  if (!en) E("[en] front matter 를 파싱할 수 없음");
  if (!ko || !en) return { ok: false, errors, warnings, stats };
  const src = srcText ? parseFrontMatter(srcText) : null;
  const expectUrl = `${SITE_POSTS}${slug}/`;

  // 1) 프론트매터 스키마 + ko/en 일치 + 출처
  for (const [lab, P] of [["ko", ko], ["en", en]]) {
    for (const k of REQUIRED) if (!P.fm[k]) E(`[${lab}] front matter '${k}' 누락`);
    // 구조·YAML·허용 키·중첩 값: Jekyll 빌드나 Pages 배포(check-images)를 깨거나 사이트 동작을 바꾸는 front matter 를 막는다.
    for (const l of P.unparsed) E(`[${lab}] front matter 줄을 해석할 수 없음: ${JSON.stringify(l.slice(0, 60))}`);
    for (const k of P.keys) if (!ALLOWED_KEYS.has(k)) E(`[${lab}] 허용되지 않은 front matter 키: ${k}`);
    for (const k of P.nested) E(`[${lab}] front matter '${k}' 는 중첩 값(매핑/목록)이 아니라 한 줄 문자열이어야 함${k === "image" ? ` — image: "/assets/catblog/${slug}/<파일>" (카드 썸네일이 문자열 경로를 기대함)` : ""}`);
    for (const [k, r] of Object.entries(P.raw)) { const why = yamlScalarIssue(r); if (why) E(`[${lab}] front matter '${k}' YAML 오류 가능 — ${why}`); }
    for (const k of ["title", "short_title", "description", "source_author", "source_blog"]) if (/[<>]/.test(P.fm[k] || "")) E(`[${lab}] front matter '${k}' 에 HTML 문자(<, >) 금지`);
    if (P.fm.source_sha && !/^[0-9a-f]{40}$/.test(P.fm.source_sha)) E(`[${lab}] source_sha 는 40자리 hex`);
    if (P.fm.image && !P.nested.includes("image")) {
      const mm = P.fm.image.match(new RegExp(`^/assets/catblog/${esc(slug)}/([^/\\s"'<>]+)$`));
      if (!mm) E(`[${lab}] image 는 /assets/catblog/${slug}/<파일> 형식의 한 줄 문자열이어야 함: ${P.fm.image.slice(0, 80)}`);
      else if (!existsSync(join(root, "assets", "catblog", slug, mm[1]))) E(`[${lab}] image 파일 없음: assets/catblog/${slug}/${mm[1]}`);
    }
    if (P.fm.layout && P.fm.layout !== "chapter") E(`[${lab}] layout 은 chapter 여야 함`);
    if (P.fm.category && P.fm.category !== "catblog") E(`[${lab}] category 는 catblog 여야 함`);
    for (const k of ["date", "source_published"]) if (P.fm[k] && !/^\d{4}-\d{2}-\d{2}$/.test(P.fm[k])) E(`[${lab}] ${k} 형식은 YYYY-MM-DD`);
    if (P.fm.order && !/^\d+$/.test(P.fm.order)) E(`[${lab}] order 는 따옴표 없는 정수`);
    if ((P.fm.title || "").length > 200) E(`[${lab}] title 이 200자 초과`);
    if ((P.fm.short_title || "").length > 70) W(`[${lab}] short_title 이 70자 초과`);
    if (P.fm.source_url && P.fm.source_url !== expectUrl) E(`[${lab}] source_url 은 ${expectUrl} 여야 함`);
    if (P.fm.canonical_url && P.fm.canonical_url !== expectUrl) E(`[${lab}] canonical_url 은 ${expectUrl} 여야 함`);
    if (P.fm.source_blog && !/The Custom Engine/.test(P.fm.source_blog)) E(`[${lab}] source_blog 에 The Custom Engine 표기 필요`);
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
  for (const [lab, P, text] of [["ko", ko, koText], ["en", en, enText]]) {
    const bytes = Buffer.byteLength(text);
    if (bytes < LIMITS.minBytes) E(`[${lab}] 파일이 너무 작음(${bytes}B) — 잘렸을 가능성`);
    if (bytes > LIMITS.maxBytes) E(`[${lab}] 파일이 너무 큼(${bytes}B)`);
    const sp = splitBody(P.body);
    parts[lab] = sp;
    if (sp.unbalanced) E(`[${lab}] 코드펜스가 닫히지 않음`);
    // Liquid: 허용 패턴(이미지 relative_url)과 {% raw %} 블록 밖의 {{ / {% 는 금지(Jekyll 빌드 깨짐·주입 방지)
    const noRaw = P.body.replace(/\{%-?\s*raw\s*-?%\}[\s\S]*?\{%-?\s*endraw\s*-?%\}/g, "");
    const allowedImg = new RegExp(`\\{\\{\\s*'/assets/catblog/${esc(slug)}/[^'\\s]+'\\s*\\|\\s*relative_url\\s*\\}\\}`, "g");
    const leftover = noRaw.replace(allowedImg, "");
    const lq = leftover.match(/\{\{|\{%/);
    if (lq) E(`[${lab}] 허용되지 않은 Liquid 구문 — ${JSON.stringify(leftover.slice(Math.max(0, lq.index - 20), lq.index + 40))} ({% raw %} 로 감싸거나 제거)`);
    if (count(P.body, /\{%-?\s*raw\s*-?%\}/g) !== count(P.body, /\{%-?\s*endraw\s*-?%\}/g)) E(`[${lab}] {% raw %}/{% endraw %} 짝이 맞지 않음`);
    // HTML 안전(펜스 밖만)
    const proseNoOk = sp.prose.replace(/onerror="this\.style\.display='none';\s*this\.(?:parentNode|closest\('figure'\))\.classList\.add\('pending'\)"/g, "");
    if (/<\s*(script|iframe|object|embed|form|style|link|meta|base)\b/i.test(proseNoOk)) E(`[${lab}] 허용되지 않은 HTML 태그(script/iframe/object/embed/form/style/link/meta/base)`);
    if (/\son[a-z]+\s*=/i.test(proseNoOk)) E(`[${lab}] 인라인 이벤트 핸들러(on*=) 금지`);
    if (/javascript:|data:text\/html/i.test(sp.prose)) E(`[${lab}] javascript:/data: URL 금지`);
    // 속성 값은 엔티티(&colon; &#106; 등)·공백을 풀어 위험한 스킴을 다시 점검한다.
    for (const m of sp.prose.matchAll(/\b(?:href|src|xlink:href|action|formaction|poster|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
      const v = decodeEntities(m[1] ?? m[2] ?? m[3] ?? "").replace(/[\u0000-\u0020\u00a0\u200b-\u200f\u2028\u2029\ufeff]/g, "").toLowerCase();
      if (/^(javascript|data|vbscript):/.test(v)) E(`[${lab}] 위험한 URL 스킴(javascript:/data:/vbscript:) — ${m[0].slice(0, 60)}`);
    }
    // check-images.mjs 는 렌더된 <source> 를 이미지로 검사하므로 <video><source> 는 Pages 배포를 실패시킨다.
    if (/<\s*source\b/i.test(sp.prose.replace(/`[^`\n]*`/g, ""))) E(`[${lab}] <source> 태그 금지 — <video src="…"> 로 표기(<source> 는 check-images 가 이미지로 검사해 Pages 배포가 실패함)`);
    if (sp.fences.some((f) => /^mermaid$/i.test(f.lang))) W(`[${lab}] mermaid 코드블록 — 이 사이트에는 mermaid 렌더러가 없음(\`\`\`text ASCII 도식 또는 표로 대체 권장)`);
    // 링크
    for (const m of sp.prose.matchAll(/(?<!!)\[[^\]]*\]\(\s*<?([^)\s>]+)/g)) {
      const u = m[1];
      if (!/^(https?:\/\/|mailto:|\/|#|\.{1,2}\/)/i.test(u)) E(`[${lab}] 허용되지 않은 링크 스킴: ${u.slice(0, 60)}`);
      if (lab === "en" && /^\/chapters\//.test(u)) E(`[${lab}] 내부 링크에 /en 접두사 필요: ${u}`);
      if (lab === "ko" && /^\/en\//.test(u)) E(`[${lab}] 한국어판 내부 링크가 /en 을 가리킴: ${u}`);
    }
    // 이미지
    const imgs = [...P.body.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]).concat([...P.body.matchAll(/!\[[^\]]*\]\(\s*([^)\s]+)/g)].map((m) => m[1]));
    parts[lab].imgs = imgs;
    for (const u of imgs) {
      const mm = u.match(new RegExp(`^\\{\\{\\s*'/assets/catblog/${esc(slug)}/([^'\\s]+)'\\s*\\|\\s*relative_url\\s*\\}\\}$`));
      if (mm) { if (!existsSync(join(root, "assets", "catblog", slug, mm[1]))) E(`[${lab}] 이미지 파일 없음: assets/catblog/${slug}/${mm[1]}`); }
      else if (/^https?:\/\//.test(u)) W(`[${lab}] 외부 이미지 URL: ${u.slice(0, 80)}`);
      else E(`[${lab}] 이미지는 {{ '/assets/catblog/${slug}/<file>' | relative_url }} 형식이어야 함: ${u.slice(0, 80)}`);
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
        const f = im.local.split("/").pop();
        if (!koText.includes(f) || !enText.includes(f)) W(`원문 이미지 ${f} 가 ko/en 본문에 모두 있지 않음`);
      }
    }
  }

  // 7) 에셋(이미지) 크기·확장자
  const aDir = join(root, "assets", "catblog", slug);
  if (existsSync(aDir)) {
    const files = readdirSync(aDir);
    if (files.length > LIMITS.maxImages) E(`이미지 ${files.length}개 > ${LIMITS.maxImages}`);
    for (const f of files) {
      const st = statSync(join(aDir, f));
      if (!IMG_EXT.has(extname(f).toLowerCase())) E(`허용되지 않은 확장자: assets/catblog/${slug}/${f}`);
      if (st.size > LIMITS.imageMax) E(`이미지 ${f} 가 ${Math.round(st.size / 1048576)}MB > 15MB`);
      else if (st.size > LIMITS.imageWarn) W(`이미지 ${f} 가 ${Math.round(st.size / 1048576)}MB`);
      if (extname(f).toLowerCase() === ".svg" && /<script|onload=/i.test(readFileSync(join(aDir, f), "utf8"))) E(`SVG 에 스크립트 포함: ${f}`);
    }
  }
  return { ok: errors.length === 0, errors, warnings, stats };
}

// ---- CLI ----
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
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
