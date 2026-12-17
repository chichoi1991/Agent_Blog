// catblog-sync/lib/rendercheck.mjs — 빌드 산출 HTML(렌더 결과) 불변식 검사 (의존성 없음)
//
// 소스 검증(validate.mjs)은 "kramdown 이 이렇게 해석할 것"이라는 모델에 기댄다. 이 모듈은 모델이 틀려도 막히도록, Jekyll 이 실제로 만든 HTML 을
// 같은 HTML 토크나이저(lib/html.mjs)로 다시 읽어 브라우저가 볼 형태를 판정한다(Markdown·Liquid 해석 차이와 무관).
//   - 글 본문 영역(`<div class="chapter-body">` ~ `<nav class="chapter-pagination">`): 위험 요소·이벤트 핸들러·URL 스킴·style 을 거부하고, 요소 중첩이 균형이어야 한다
//     (컨테이너 탈출 `</div></article>` 탐지).
//   - 텍스트 전용 컨테이너(제목·설명·저자·사이드바 라벨·카드 제목 등): 안에 태그가 있으면 안 된다 — 템플릿이 front matter 값을 이스케이프 없이 출력하기 때문이다.
import { parseTagAt, linkUrlIssue, decodeCharRefs } from "./html.mjs";
import { DANGEROUS, styleIssue } from "./policy.mjs";

const RAWTEXT = new Set(["script", "style", "textarea", "title", "xmp", "iframe", "noembed", "noframes", "noscript"]);
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const URL_ATTRS = new Set(["href", "src", "poster", "action", "formaction", "cite", "data", "background", "longdesc", "manifest", "codebase", "ping", "xlink:href", "usemap"]);
const BAD_ATTRS = new Set(["srcdoc", "formaction", "ping", "xlink:href", "action", "background", "data", "codebase", "manifest", "http-equiv"]);
const ONERROR_OK = new Set(["this.style.display='none';this.parentNode.classList.add('pending')", "this.style.display='none';this.closest('figure').classList.add('pending')"]);
export const TEXT_ONLY_CLASSES = new Set(["chapter-title", "chapter-desc", "chapter-postmeta", "sidebar-label", "pagination-title", "post-card-title", "post-card-desc", "post-card-author", "hcard-title", "chapter-badge"]);

// 문서 전체를 토큰으로 나눈다. raw text 요소(script·style·title·textarea 등)의 내용은 태그로 읽지 않고 rawtext 토큰으로 낸다.
export function* tokenize(html) {
  const s = String(html);
  let i = 0;
  while (i < s.length) {
    const lt = s.indexOf("<", i);
    if (lt < 0) return;
    const t = parseTagAt(s, lt);
    if (t.kind === "text") { i = lt + 1; continue; }
    if (t.kind === "incomplete") { yield { t: "incomplete", pos: lt }; return; }
    if (t.kind === "special") { yield { t: "special", what: t.what, pos: lt, end: t.end }; i = t.end; continue; }
    yield { t: t.kind, name: t.name, attrs: t.attrs, selfClosing: t.selfClosing, pos: lt, end: t.end };
    i = t.end;
    if (t.kind === "start" && RAWTEXT.has(t.name)) {
      const m = s.slice(i).match(new RegExp(`</${t.name}(?=[\\t\\n\\f\\r />])`, "i"));
      const stop = m ? i + m.index : s.length;
      yield { t: "rawtext", of: t.name, text: s.slice(i, stop), pos: i, end: stop };
      i = stop;
    }
  }
}

const attr = (tag, n) => tag.attrs.find((a) => a.name === n)?.value ?? null;
const classes = (tag) => String(attr(tag, "class") ?? "").split(/\s+/).filter(Boolean);

// 한 토큰 열이 안전한지 판정한다(요소·속성·URL·style·균형). opts: { allowVideo }
export function renderIssues(html, { allowVideo = false } = {}) {
  const out = [];
  const stack = [];
  for (const tok of tokenize(html)) {
    if (tok.t === "incomplete") { out.push(`닫히지 않은 태그(위치 ${tok.pos})`); break; }
    if (tok.t === "special") { out.push(`HTML 주석·선언·처리 명령(${tok.what})`); continue; }
    if (tok.t === "rawtext") continue;
    if (tok.t === "end") {
      if (VOID.has(tok.name)) continue;
      if (stack.length && stack[stack.length - 1] === tok.name) stack.pop();
      else { out.push(`</${tok.name}> 가 열린 요소와 짝이 맞지 않음(열린 요소: ${stack.length ? "<" + stack[stack.length - 1] + ">" : "없음"})`); const k = stack.lastIndexOf(tok.name); if (k >= 0) stack.length = k; }
      continue;
    }
    const name = tok.name;
    if (DANGEROUS.has(name) && !(allowVideo && name === "video")) out.push(`위험한 요소 <${name}>`);
    for (const a of tok.attrs) {
      const an = a.name, v = a.value ?? "";
      if (/^on/.test(an)) { if (!(an === "onerror" && name === "img" && ONERROR_OK.has(a.value))) out.push(`<${name}> 이벤트 핸들러 ${an}`); continue; }
      if (BAD_ATTRS.has(an)) { out.push(`<${name}> 위험한 속성 ${an}`); continue; }
      if (an === "style") { const why = styleIssue(v); if (why) out.push(`<${name}> style 거부(${why})`); continue; }
      if (an === "srcset") { for (const c of v.split(",")) { const u = c.trim().split(/\s+/)[0]; if (u && linkUrlIssue(u)) out.push(`<${name}> srcset URL 거부(${u.slice(0, 40)})`); } continue; }
      if (URL_ATTRS.has(an)) { const why = linkUrlIssue(v); if (why) out.push(`<${name} ${an}> ${why}: ${v.slice(0, 50)}`); }
    }
    if (!VOID.has(name) && !tok.selfClosing) stack.push(name);
  }
  if (stack.length) out.push(`닫히지 않은 요소 <${stack[stack.length - 1]}> (${stack.length}개)`);
  return out;
}

// 텍스트 전용 컨테이너 안에 태그가 있는지 본다(문서 전체). 반환: 위반 문자열 배열
export function textOnlyIssues(html) {
  const out = [];
  let box = null; // { name, cls }
  for (const tok of tokenize(html)) {
    if (tok.t === "rawtext") { if (tok.of === "title" && /[<]/.test(tok.text)) out.push("<title> 안에 '<' 가 있음"); continue; }
    if (box) {
      if (tok.t === "end" && tok.name === box.name) { box = null; continue; }
      if (tok.t === "incomplete") { out.push(`텍스트 전용 컨테이너(${box.cls}) 안의 닫히지 않은 태그`); box = null; break; }
      out.push(`텍스트 전용 컨테이너(${box.cls}) 안에 ${tok.t === "special" ? "마크업" : tok.t === "end" ? `</${tok.name}>` : `<${tok.name}>`} 가 있음`);
      if (tok.t === "start" && !VOID.has(tok.name)) box = null; // 한 번 보고 후 빠져나와 연쇄 보고를 막는다
      continue;
    }
    if (tok.t === "start") { const c = classes(tok).find((x) => TEXT_ONLY_CLASSES.has(x)); if (c && !VOID.has(tok.name) && !tok.selfClosing) box = { name: tok.name, cls: c }; }
  }
  return out;
}

// `<div class="chapter-body">` 안쪽 HTML(다음 `<nav class="chapter-pagination">` 직전까지). 없으면 null.
export function chapterBody(html) {
  const s = String(html);
  const a = s.search(/<div\b[^>]*class="[^"]*\bchapter-body\b[^"]*"[^>]*>/);
  if (a < 0) return null;
  const open = s.slice(a).match(/^<div\b[^>]*>/)[0];
  const from = a + open.length;
  const rest = s.slice(from);
  const b = rest.search(/<nav\b[^>]*class="[^"]*\bchapter-pagination\b/);
  if (b < 0) return null;
  const inner = rest.slice(0, b);
  // 본문 영역 끝의 레이아웃 `</div>`(chapter-body 닫기) 한 개는 영역 밖이다.
  const m = inner.match(/<\/div>\s*$/);
  return m ? inner.slice(0, inner.length - m[0].length) : inner;
}

// 조건에 맞는 요소의 본문을 모은다: { tok, text, hasTags, closed }. text 는 여는 태그 뒤 ~ 짝이 되는 닫는 태그 앞(같은 이름의 중첩을 센다).
export function elements(html, match) {
  const s = String(html), toks = [...tokenize(s)], out = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.t !== "start" || VOID.has(t.name) || t.selfClosing || !match(t)) continue;
    let depth = 1, j = i + 1, hasTags = false;
    for (; j < toks.length; j++) {
      const u = toks[j];
      if (u.t === "rawtext") continue;
      if (u.t === "end" && u.name === t.name && --depth === 0) break;
      if (u.t === "start" && u.name === t.name) depth++;
      hasTags = true;
    }
    out.push(j >= toks.length ? { tok: t, text: s.slice(t.end), hasTags: true, closed: false } : { tok: t, text: s.slice(t.end, toks[j].pos), hasTags, closed: true });
  }
  return out;
}
const norm = (x) => String(x).replace(/\s+/g, " ").trim();
const decoded = (x) => { const d = decodeCharRefs(x); return d.unknown ? null : norm(d.text); };
const withClass = (cls) => (t) => classes(t).includes(cls);

// 템플릿 슬롯의 값이 front matter 원문과 정확히 같은지 본다. 값에 `</p>` 같은 닫는 태그가 섞여 컨테이너를 일찍 닫아도(텍스트 전용 검사는 놓침) 본문이 달라지므로 드러난다.
//   expect: { title, description, author, date, shortTitle, slug, lang } (slug·lang 은 사이드바 링크 위치 판정용)
export function valueIssues(html, expect) {
  const out = [];
  const one = (cls, check, label) => {
    const els = elements(html, withClass(cls));
    if (els.length === 0) { out.push(`${label}(${cls}) 요소를 찾지 못함`); return; }
    const e = els[0];
    if (!e.closed || e.hasTags) out.push(`${label}(${cls}) 안에 태그가 있거나 닫히지 않음`);
    else if (!check(decoded(e.text))) out.push(`${label}(${cls}) 내용이 front matter 값과 다름: ${norm(e.text).slice(0, 60)}`);
  };
  if (expect.title != null) one("chapter-title", (d) => d === norm(expect.title), "제목");
  if (expect.description != null) one("chapter-desc", (d) => d === norm(expect.description), "설명");
  if (expect.date != null || expect.author != null) one("chapter-postmeta", (d) => d !== null && (expect.date == null || d.includes(expect.date)) && (expect.author == null || d.endsWith(norm(expect.author))), "게시 정보");
  if (expect.shortTitle != null && expect.slug) {
    const tail = `${expect.lang === "en" ? "/en" : ""}/chapters/catblog-${expect.slug}/`;
    for (const e of elements(html, (t) => t.name === "a" && !classes(t).includes("lang-opt") && String(attr(t, "href") ?? "").endsWith(tail))) {
      const d = decoded(e.text);
      if (!e.closed || e.hasTags || d === null || !(d === norm(expect.shortTitle) || d.replace(/^\d+\.\s+/, "") === norm(expect.shortTitle))) out.push(`사이드바 링크 텍스트가 short_title 과 다름: ${norm(e.text).slice(0, 60)}`);
    }
  }
  return out;
}

// 새 글 페이지(챕터) 검사: 본문 영역 불변식 + 텍스트 전용 컨테이너 + (expect 가 있으면) 템플릿 슬롯 값 일치. 반환: 위반 문자열 배열
export function checkChapterPage(html, { legacy = false, expect = null } = {}) {
  const issues = [];
  const body = chapterBody(html);
  if (body === null) issues.push("본문 영역(chapter-body ~ chapter-pagination)을 찾지 못함 — 레이아웃이 바뀌었거나 컨테이너가 깨짐");
  else for (const m of renderIssues(body, { allowVideo: legacy })) issues.push(`[본문] ${m}`);
  for (const m of textOnlyIssues(html)) issues.push(`[텍스트 컨테이너] ${m}`);
  if (expect) for (const m of valueIssues(html, expect)) issues.push(`[슬롯 값] ${m}`);
  return issues;
}
// 목록 페이지(홈·/catblog/ 등) 검사: 카드·사이드바의 텍스트 전용 컨테이너, 카드 이미지 src 모양, (expect 가 있으면) 새 글 카드의 제목·설명·저자 일치.
export function checkListPage(html, { expect = null } = {}) {
  const issues = textOnlyIssues(html).map((m) => `[텍스트 컨테이너] ${m}`);
  for (const tok of tokenize(html)) {
    if (tok.t !== "start" || tok.name !== "img") continue;
    const src = attr(tok, "src");
    if (src !== null && /^\s*(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(src.replace(/[\u0000-\u0020]/g, ""))) issues.push(`[카드 이미지] 외부 URL 금지: ${src.slice(0, 60)}`);
  }
  if (expect?.slug) {
    const tail = `${expect.lang === "en" ? "/en" : ""}/chapters/catblog-${expect.slug}/`;
    for (const card of elements(html, (t) => t.name === "a" && classes(t).includes("post-card-link") && String(attr(t, "href") ?? "").endsWith(tail))) {
      if (!card.closed) { issues.push("[슬롯 값] 새 글 카드가 닫히지 않음"); continue; }
      const sub = (cls, want, label) => { const e = elements(card.text, withClass(cls))[0]; if (e && (e.hasTags || !e.closed || !want(decoded(e.text)))) issues.push(`[슬롯 값] 카드 ${label}(${cls}) 가 front matter 값과 다르거나 태그가 있음: ${norm(e.text).slice(0, 60)}`); };
      if (expect.title != null) sub("post-card-title", (d) => d === norm(expect.title), "제목");
      if (expect.description != null) sub("post-card-desc", (d) => d === norm(expect.description), "설명");
      if (expect.author != null) sub("post-card-author", (d) => d !== null && d.endsWith(norm(expect.author)), "저자");
    }
  }
  return issues;
}
