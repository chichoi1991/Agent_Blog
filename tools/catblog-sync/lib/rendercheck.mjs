// catblog-sync/lib/rendercheck.mjs — 빌드 산출 HTML(렌더 결과) 불변식 검사 (의존성 없음)
//
// 소스 검증(validate.mjs)은 "kramdown 이 이렇게 해석할 것"이라는 모델에 기댄다. 이 모듈은 모델이 틀려도 막히도록, Jekyll 이 실제로 만든 HTML 을
// 같은 HTML 토크나이저(lib/html.mjs)로 다시 읽어 브라우저가 볼 형태를 판정한다(Markdown·Liquid 해석 차이와 무관).
// 소스 검증기가 kramdown 해석을 잘못 모델링해도(코드 스팬·표 셀 분할·Liquid 처리 …) 막히는 독립 방어선이므로 '막을 것의 목록'이 아니라 '허용할 것의 목록'으로 판정한다.
//   - 글 본문 영역(`<div class="chapter-body">` ~ 레이아웃의 `<nav class="chapter-pagination">`): 허용 요소·속성·class·id 만 통과하고(목록 밖은 모두 위반) URL 스킴·style 을 거부하며,
//     요소 중첩이 균형이어야 한다(컨테이너 탈출 `</div></article>` 탐지). 본문에 위조한 nav·컨테이너가 있으면(검사 구간을 끊거나 속이는 수법) 위반이다 — 구간 끝은 마지막 nav.
//   - 텍스트 전용 컨테이너(제목·설명·저자·사이드바 라벨·카드 제목 등): 안에 태그가 있으면 안 된다 — 템플릿이 front matter 값을 이스케이프 없이 출력하기 때문이다.
import { parseTagAt, linkUrlIssue, decodeCharRefs } from "./html.mjs";
import { DANGEROUS, ELEMENTS, LEGACY_ELEMENTS, VALUE_RULES, VIDEO_HOST, styleIssue, classIssue, idIssue } from "./policy.mjs";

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
      yield { t: "rawtext", of: t.name, text: s.slice(i, stop), pos: i, end: stop, unterminated: !m };
      i = stop;
    }
  }
}

const attr = (tag, n) => tag.attrs.find((a) => a.name === n)?.value ?? null;
const classes = (tag) => String(attr(tag, "class") ?? "").split(/\s+/).filter(Boolean);

// ---- 렌더 결과의 허용목록 ----
// 소스 정책(lib/policy.mjs)의 허용 요소·속성에, kramdown·rouge 가 스스로 만들어 내는 것(각주·표 정렬·작업 목록)을 더한다.
const RENDER_ATTRS = { a: ["rel", "role"], sup: ["id", "role"], li: ["id", "role"], div: ["role"], th: ["style"], td: ["style"] };
const ROLES = new Set(["doc-noteref", "doc-endnotes", "doc-endnote", "doc-backlink"]);
const attrsFor = (name, legacy) => { const base = ELEMENTS[name] ?? (legacy ? LEGACY_ELEMENTS[name] : undefined); return base ? new Set([...base, ...(RENDER_ATTRS[name] ?? [])]) : null; };

// GFM 작업 목록(- [ ] x)이 만드는 비활성 체크박스만 허용한다: <input type="checkbox" class="task-list-item-checkbox" disabled="disabled" [checked="checked"]>
function taskInputIssue(tok) {
  const at = Object.fromEntries(tok.attrs.map((a) => [a.name, a.value ?? ""]));
  const ok = tok.attrs.every((a) => ["type", "class", "disabled", "checked"].includes(a.name)) && at.type === "checkbox" && at.class === "task-list-item-checkbox"
    && "disabled" in at && ["", "disabled"].includes(at.disabled) && (!("checked" in at) || ["", "checked"].includes(at.checked));
  return ok ? null : "<input> 은 작업 목록의 비활성 체크박스(type=checkbox, disabled)만 허용";
}
const LOCAL_SRC = /^\/(?!\/)[^\s"'<>\\]+$/;

// 한 토큰 열이 안전한지 판정한다(요소·속성·class·id·URL·style·균형). opts: { allowVideo, legacy, slug }
//   legacy: 이미 게시된 글의 회귀 점검 — 알 수 없는 요소(꺾쇠 플레이스홀더 등)는 넘어가고 <video>·제목 밖 id 를 허용한다(활성 속성·위험 요소·핸들러는 그대로 위반).
//   slug:   주어지면 <img src> 가 /assets/catblog/<slug>/ 아래의 로컬 경로여야 한다(없으면 로컬 절대 경로면 된다).
export function renderIssues(html, { allowVideo = false, legacy = allowVideo, slug = null } = {}) {
  const out = [];
  const stack = [];
  const imgSrc = slug ? new RegExp(`^/(?:[^/\\s"'<>\\\\]+/)*assets/catblog/${slug.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/[A-Za-z0-9][A-Za-z0-9._-]*$`) : null;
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
    const name = tok.name, allowed = attrsFor(name, legacy);
    if (name === "input") { const why = taskInputIssue(tok); if (why) out.push(why); }
    else if (!allowed) {
      if (DANGEROUS.has(name) && !(allowVideo && name === "video")) out.push(`위험한 요소 <${name}>`);
      else if (!legacy) out.push(`허용되지 않은 요소 <${name}>`);
    }
    const seen = new Set();
    for (const a of name === "input" ? [] : tok.attrs) {
      const an = a.name, v = a.value ?? "";
      if (seen.has(an)) { out.push(`<${name}> 속성 중복 ${an}`); continue; }
      seen.add(an);
      if (/^on/.test(an)) { if (!(an === "onerror" && name === "img" && ONERROR_OK.has(a.value))) out.push(`<${name}> 이벤트 핸들러 ${an}`); continue; }
      if (BAD_ATTRS.has(an)) { out.push(`<${name}> 위험한 속성 ${an}`); continue; }
      if (an === "style") { const why = styleIssue(v); if (why) out.push(`<${name}> style 거부(${why})`); if (allowed && !allowed.has(an)) out.push(`<${name}> 허용되지 않은 속성 ${an}`); continue; }
      if (an === "srcset") { out.push(`<${name}> 허용되지 않은 속성 srcset(허용목록에 없고 외부 이미지를 불러올 수 있음)`); continue; } // 로컬 srcset 도 쓰지 않는다 — 어떤 요소의 허용 속성에도 없음
      if (URL_ATTRS.has(an)) {
        const why = linkUrlIssue(v);
        if (why) out.push(`<${name} ${an}> ${why}: ${v.slice(0, 50)}`);
        if (name === "img" && an === "src" && !(imgSrc ? imgSrc.test(v) : LOCAL_SRC.test(v))) out.push(`<img src> 는 ${slug ? `/assets/catblog/${slug}/ 아래의 ` : ""}로컬 경로만 허용(외부 이미지 금지): ${v.slice(0, 60)}`);
      }
      if (!allowed) continue; // legacy 의 알 수 없는 요소: 활성 속성만 본다
      if (!allowed.has(an)) { out.push(`<${name}> 허용되지 않은 속성 ${an}`); continue; }
      if (an === "class") { const why = classIssue(v, { rendered: true }); if (why) out.push(`<${name}> ${why}`); continue; }
      if (an === "id") { const why = idIssue(name, v, { legacy, rendered: true }); if (why) out.push(`<${name}> ${why.msg}`); continue; }
      if (name === "video" && (an === "src" || an === "poster")) { if (!VIDEO_HOST.test(v)) out.push(`<video ${an}> 는 https://microsoft.github.io/mcscatblog/assets/ 아래만 허용: ${v.slice(0, 60)}`); continue; }
      if (an === "href" || an === "src") continue; // 위의 URL 판정
      if (an === "role") { if (!ROLES.has(v)) out.push(`<${name}> role="${v.slice(0, 24)}" 은(는) 허용되지 않음`); continue; }
      if (an === "rel") { if (v !== "footnote") out.push(`<${name}> rel="${v.slice(0, 24)}" 은(는) 허용되지 않음`); continue; }
      if (an === "onerror") continue; // 위의 핸들러 판정
      const rule = VALUE_RULES[an];
      if (!rule) out.push(`<${name} ${an}> 값 규칙이 없어 거부`);
      else if (!rule(v)) out.push(`<${name} ${an}="${v.slice(0, 30)}"> 값이 허용 형식이 아님`);
    }
    if (!VOID.has(name) && !tok.selfClosing) stack.push(name);
  }
  if (stack.length) out.push(`닫히지 않은 요소 <${stack[stack.length - 1]}> (${stack.length}개)`);
  return out;
}
// 텍스트 전용 컨테이너 안에 태그가 있는지 본다(문서 전체). 반환: { msg, pos }[] — pos 는 문제가 된 토큰의 위치(어느 글의 카드·링크 안인지 가르는 데 쓴다)
export function textOnlyIssuesAt(html) {
  const out = [];
  let box = null; // { name, cls }
  for (const tok of tokenize(html)) {
    if (tok.t === "rawtext") { if (tok.of === "title" && /[<]/.test(tok.text)) out.push({ msg: "<title> 안에 '<' 가 있음", pos: tok.pos }); continue; }
    if (box) {
      if (tok.t === "end" && tok.name === box.name) { box = null; continue; }
      if (tok.t === "incomplete") { out.push({ msg: `텍스트 전용 컨테이너(${box.cls}) 안의 닫히지 않은 태그`, pos: tok.pos }); box = null; break; }
      out.push({ msg: `텍스트 전용 컨테이너(${box.cls}) 안에 ${tok.t === "special" ? "마크업" : tok.t === "end" ? `</${tok.name}>` : `<${tok.name}>`} 가 있음`, pos: tok.pos });
      if (tok.t === "start" && !VOID.has(tok.name)) box = null; // 한 번 보고 후 빠져나와 연쇄 보고를 막는다
      continue;
    }
    if (tok.t === "start") { const c = classes(tok).find((x) => TEXT_ONLY_CLASSES.has(x)); if (c && !VOID.has(tok.name) && !tok.selfClosing) box = { name: tok.name, cls: c }; }
  }
  return out;
}
export const textOnlyIssues = (html) => textOnlyIssuesAt(html).map((x) => x.msg);
// 레이아웃의 본문 컨테이너(`<div class="chapter-body">`)와 쪽 이동 nav(`<nav class="chapter-pagination">`) 시작 태그들. 토크나이저로 찾으므로 속성값·raw text 안의 글자는 세지 않는다.
export function chapterFrame(html) {
  const bodies = [], navs = [];
  for (const t of tokenize(html)) {
    if (t.t !== "start") continue;
    if (t.name === "div" && classes(t).includes("chapter-body")) bodies.push(t);
    else if (t.name === "nav" && classes(t).includes("chapter-pagination")) navs.push(t);
  }
  return { bodies, navs };
}
// 본문 영역: 첫 컨테이너의 여는 태그 뒤 ~ '마지막' chapter-pagination nav 앞. 레이아웃의 nav 는 항상 본문 뒤에 있으므로 마지막 것이 진짜이고,
// 본문이 위조한 nav 가 구간을 일찍 끊어 그 뒤의 내용을 검사 밖으로 빼돌릴 수 없다. 없으면 null.
export function chapterBody(html) {
  const { bodies, navs } = chapterFrame(html);
  if (!bodies.length || !navs.length) return null;
  const a = bodies[0], b = navs[navs.length - 1];
  if (b.pos < a.end) return null;
  const inner = String(html).slice(a.end, b.pos);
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
// 본문에 위조한 컨테이너·nav 가 있으면(개수가 1 을 넘으면) 위반이다. 개수가 0 이면 레이아웃이 바뀐 것이라 아래 '본문 영역(' 메시지(check-render 가 layout 종류로 분류)만 낸다 —
// 다만 글자로 센 `<nav` 여는 모양과 파서가 읽은 nav 시작 태그 수가 어긋나면(본문이 레이아웃을 삼킨 것) 그 원인은 이 글이라 PR 귀속 위반을 함께 낸다.
export function checkChapterPage(html, { legacy = false, expect = null, slug = expect?.slug ?? null } = {}) {
  const issues = [];
  // 본문의 닫히지 않은 raw text 요소(<textarea>·<title>·<script> 등)나 닫히지 않은 속성 따옴표는 뒤따르는 레이아웃을 삼켜, 파서가 레이아웃의 chapter-pagination nav 를 못 보게 만든다.
  // 레이아웃 뒤쪽에는 인라인 <script> 가 있어 본문의 닫히지 않은 <script> 는 그 `</script>` 에서 '닫혀' 페이지 끝까지 이어지지도 않는다 — 그러면 검사 구간이 위조 nav 에서 끊기거나 아예 없어도
  // (아래 '본문 영역(' 메시지는 레이아웃 문제로 분류돼 보류되고, 위조 nav 뒤의 내용은 검사 밖이다) 글 탓인 것이 가려진다. 그래서 글자로 센 `<nav` 여는 모양과 파서가 읽은 nav 시작 태그 수를 대조한다.
  // 글자 쪽은 속성을 해석하지 않는다: 속성을 읽는 정규식(`<nav[^>]*chapter-pagination`)은 위조 nav 의 따옴표 안 `>`(`<nav title=">" class="chapter-pagination">`)로 속일 수 있다.
  // 토크나이저가 nav 로 읽는 것은 모두 이 글자열(태그 이름은 공백·`/`·`>` 에서 끝남)이므로 글자 수가 많으면 어딘가의 nav 가 태그 밖(주석·속성 값·raw text)에 있다는 뜻이다.
  // 정상 페이지는 둘이 같고(레이아웃·include 의 nav 는 모두 태그), 어긋나면 본문이 레이아웃을 삼킨 것이니 PR 귀속 위반이다(수정 요청·실패 처리로 이어져 같은 PR 이 계속 선택되며 다음 글을 막지 않는다).
  // 레이아웃·include 가 `<nav` 를 태그가 아닌 곳(스크립트 문자열·주석)에 쓰면 모든 글이 걸리므로 그렇게 쓰지 말 것(rendercheck.test.mjs 가 레이아웃 파일로 시험한다).
  let navStarts = 0;
  for (const tk of tokenize(html)) {
    if (tk.t === "rawtext" && tk.unterminated) issues.push(`[본문] 닫히지 않은 <${tk.of}> — raw text 요소가 페이지 끝까지 이어져 레이아웃 마커를 삼킴`);
    else if (tk.t === "start" && tk.name === "nav") navStarts++;
  }
  const { bodies, navs } = chapterFrame(html);
  const navOpeners = (String(html).match(/<nav(?=[ \t\n\f\r/>])/gi) || []).length;
  if (navOpeners !== navStarts) issues.push(`[본문] 레이아웃의 nav 가 파서에 보이지 않음(<nav 글자 ${navOpeners}개, 파서가 읽은 nav 요소 ${navStarts}개) — 본문의 닫히지 않은 raw text 요소·속성 따옴표가 레이아웃을 삼켰거나 <nav 가 주석·속성 값 안에 있음`);
  if (bodies.length > 1) issues.push(`[본문] chapter-body 컨테이너가 ${bodies.length}개 — 본문에 위조한 컨테이너가 있음(레이아웃에는 1개)`);
  if (navs.length > 1) issues.push(`[본문] chapter-pagination nav 가 ${navs.length}개 — 본문에 위조한 nav 가 있음(레이아웃에는 1개)`);
  const body = chapterBody(html);
  if (body === null) issues.push("본문 영역(chapter-body ~ chapter-pagination)을 찾지 못함 — 레이아웃이 바뀌었거나 컨테이너가 깨짐");
  else for (const m of renderIssues(body, { legacy, slug })) issues.push(`[본문] ${m}`);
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

// 새 글(slug)로 가는 링크 `<a href=".../chapters/catblog-<slug>/">` 요소(카드·사이드바·홈 가로 카드)가 차지하는 구간 [start, end). 겹치면 합친다. 안 닫혔으면 문서 끝까지(= 그 뒤는 이 글이 깨뜨린 것).
export function slugRegions(html, slug, lang = "ko") {
  const s = String(html), tail = `${lang === "en" ? "/en" : ""}/chapters/catblog-${slug}/`, toks = [...tokenize(s)], spans = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.t !== "start" || t.name !== "a" || t.selfClosing || !String(attr(t, "href") ?? "").endsWith(tail)) continue;
    let depth = 1, j = i + 1;
    for (; j < toks.length; j++) {
      const u = toks[j];
      if (u.t === "rawtext") continue;
      if (u.t === "end" && u.name === "a" && --depth === 0) break;
      if (u.t === "start" && u.name === "a") depth++;
    }
    spans.push({ start: t.pos, end: j >= toks.length ? s.length : toks[j].end });
  }
  spans.sort((a, b) => a.start - b.start);
  const merged = [];
  for (const r of spans) { const last = merged[merged.length - 1]; if (last && r.start <= last.end) last.end = Math.max(last.end, r.end); else merged.push({ ...r }); }
  return merged;
}

// 목록 페이지 검사를 '이 글 때문인 위반'(scope "new" — 새 글의 카드·링크 안과 슬롯 값 불일치)과 '그 밖'(scope "other" — 기존 글의 카드·사이드바·헤더 등)으로 나눈다.
// 목록 페이지에는 모든 글이 있어서, 기존 글 하나의 문제를 이 PR 의 탓으로 돌려 Copilot 세션을 소진하지 않게 하기 위해서다. 반환: { msg, scope }[]
export function checkListPageScoped(html, { expect = null, slug = expect?.slug ?? null, lang = expect?.lang ?? "ko" } = {}) {
  const s = String(html), regions = slug ? slugRegions(s, slug, lang) : [];
  let mineHtml = "", restHtml = "", at = 0;
  for (const r of regions) { mineHtml += s.slice(r.start, r.end) + "\n"; restHtml += s.slice(at, r.start); at = r.end; }
  restHtml += s.slice(at);
  return [
    ...checkListPage(mineHtml, { expect }).map((msg) => ({ msg, scope: "new" })),
    ...checkListPage(restHtml, {}).map((msg) => ({ msg, scope: "other" })),
  ];
}
