// catblog-sync/lib/policy.mjs — 본문 HTML 허용 정책 (의존성 없음)
// 어떤 요소·속성·URL·style 이 허용되는지를 한곳에 둔다. 토크나이저(lib/html.mjs)와 스캐너(lib/bodyscan.mjs)가 찾은 사실을 이 정책으로 판정한다.
// 허용목록은 현재 게시본 60개가 실제로 쓰는 요소·속성·class 에서 출발했고(백테스트 30/30), 그 밖의 값은 모두 거부한다.
// 소스 검증기(validate.mjs)와 렌더 결과 검사(lib/rendercheck.mjs)가 같은 목록을 쓴다 — 렌더 결과 쪽은 kramdown·rouge 가 만들어 내는 요소·class·속성을 더 허용한다.
import { classifyUrl, decodeCharRefs, linkUrlIssue } from "./html.mjs";

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// 요소별 허용 속성. 목록에 없는 요소·속성은 거부한다.
const BLOCK_ATTRS = ["class", "id", "markdown"];
export const ELEMENTS = {
  a: ["href", "title", "class"], abbr: ["title"], b: [], blockquote: ["class", "markdown"], br: [], caption: [], code: ["class"], col: [], colgroup: [],
  dd: ["markdown"], del: [], details: ["class", "open", "markdown"], div: ["class", "id", "style", "markdown"], dl: ["markdown"], dt: [], em: [],
  figcaption: ["class", "markdown"], figure: ["class", "markdown"], hr: [], i: [], img: ["src", "alt", "loading", "onerror", "title"], ins: [], kbd: [], li: ["class", "markdown"],
  mark: [], ol: ["class", "start", "markdown"], p: ["class", "markdown"], pre: ["class"], q: [], s: [], samp: [], section: ["class", "id", "style", "markdown"], small: [],
  span: ["class", "style"], strong: ["class"], sub: [], summary: ["class", "markdown"], sup: [], table: ["class", "markdown"], tbody: [], td: ["class", "colspan", "rowspan", "align"],
  tfoot: [], th: ["class", "colspan", "rowspan", "align"], thead: [], tr: [], u: [], ul: ["class", "markdown"],
  ...Object.fromEntries(["h1", "h2", "h3", "h4", "h5", "h6"].map((h) => [h, [...BLOCK_ATTRS, "data-toc-skip"]])),
};
// 기존 게시본(catblog28)만 쓰는 영상. 신규 글에서는 금지하고 일반 https 링크로 쓰게 한다.
export const LEGACY_ELEMENTS = { video: ["controls", "muted", "playsinline", "src", "poster", "title", "preload"] };
// 허용 목록에 없을 뿐 아니라 그 자체로 위험하거나 배포·렌더를 깨뜨리는 요소(legacy 에서도 오류)
export const DANGEROUS = new Set(["script", "iframe", "frame", "frameset", "object", "embed", "applet", "meta", "link", "base", "form", "input", "button", "select", "option", "textarea", "style",
  "svg", "math", "template", "source", "picture", "track", "audio", "video", "canvas", "dialog", "noscript", "noembed", "noframes", "xmp", "plaintext", "listing", "title", "head", "body", "html",
  "image", "isindex", "bgsound", "marquee", "blink", "slot", "portal", "keygen", "menu", "menuitem", "param", "fencedframe"]);

const ACTIVE_ATTRS = new Set(["style", "srcdoc", "formaction", "action", "href", "src", "xlink:href", "ping", "poster", "data", "background", "srcset", "codebase", "manifest", "content", "http-equiv", "is", "form"]);
const ONERROR_OK = new Set(["this.style.display='none';this.parentNode.classList.add('pending')", "this.style.display='none';this.closest('figure').classList.add('pending')"]);
export const VIDEO_HOST = /^https:\/\/microsoft\.github\.io\/mcscatblog\/assets\/[A-Za-z0-9._\/-]+$/;

// style 속성 allowlist: 레이아웃(grid/flex·여백·너비·색·테두리)만. position·inset·z-index·transform·filter·content·url()·@import·역슬래시는 오버레이(클릭재킹)·외부 로드·난독화 경로라 금지.
const LEN = /^[A-Za-z0-9\s.,%()+\-]+$/;
const NOVIEWPORT = /(?:vw|vh|vmin|vmax|dvh|svh|lvh|dvw|svw|lvw)\b/i;
const NEG = /(?:^|[\s(,])-\s*[\d.]/;
const COLOR = /^(?:#[0-9a-fA-F]{3,8}|[a-zA-Z]+|(?:rgb|rgba|hsl|hsla)\([0-9\s.,%/]+\))$/;
const lengthProp = (v) => LEN.test(v) && !NOVIEWPORT.test(v) && !NEG.test(v);
const STYLE_PROPS = {
  display: (v) => /^(?:grid|flex|block|inline-block|inline)$/.test(v),
  "grid-template-columns": (v) => LEN.test(v), "grid-template-rows": (v) => LEN.test(v),
  gap: lengthProp, "row-gap": lengthProp, "column-gap": lengthProp,
  ...Object.fromEntries(["padding", "padding-top", "padding-right", "padding-bottom", "padding-left", "margin", "margin-top", "margin-right", "margin-bottom", "margin-left", "min-width", "max-width", "width", "min-height", "max-height"].map((p) => [p, lengthProp])),
  "text-align": (v) => /^(?:left|right|center|justify|start|end)$/.test(v),
  color: (v) => COLOR.test(v), "background-color": (v) => COLOR.test(v), "border-color": (v) => COLOR.test(v),
  ...Object.fromEntries(["border", "border-top", "border-right", "border-bottom", "border-left", "border-width", "border-style", "border-radius"].map((p) => [p, (v) => /^[A-Za-z0-9\s.,%()#\-]+$/.test(v) && !NOVIEWPORT.test(v) && !/\burl\b/i.test(v)])),
  "font-weight": (v) => /^(?:normal|bold|[1-9]00)$/.test(v), "font-style": (v) => /^(?:normal|italic)$/.test(v),
  overflow: (v) => /^(?:auto|hidden|visible|scroll)$/.test(v), "overflow-x": (v) => /^(?:auto|hidden|visible|scroll)$/.test(v),
};

// style 속성값(원문)을 판정한다. 브라우저는 속성값의 문자 참조를 먼저 해제한 뒤 CSS 로 해석하므로 같은 순서로 본다. 사유 또는 null.
export function styleIssue(raw) {
  const { text, unknown } = decodeCharRefs(raw);
  if (unknown) return "알 수 없는 문자 참조";
  if (/[\\<>{}@]|\/\*|\*\/|\burl\s*\(|expression\s*\(|image(?:-set)?\s*\(|\battr\s*\(|\bvar\s*\(|\benv\s*\(|!\s*important|javascript|[\u0000-\u0008\u000b-\u001f\u007f]/i.test(text)) return "금지된 구문(url()·expression()·@·\\·/* */·var() 등)";
  for (const decl of text.split(";")) {
    const d = decl.trim();
    if (!d) continue;
    const idx = d.indexOf(":");
    if (idx <= 0) return `해석할 수 없는 선언: ${d.slice(0, 40)}`;
    const prop = d.slice(0, idx).trim().toLowerCase(), val = d.slice(idx + 1).trim();
    const ok = STYLE_PROPS[prop];
    if (!ok) return `허용되지 않은 CSS 속성: ${prop}`;
    if (!val || !ok(val)) return `허용되지 않은 값: ${prop}: ${val.slice(0, 40)}`;
  }
  return null;
}

// 에셋 파일명: 영숫자로 시작하고 `..` 를 포함하지 않는 [A-Za-z0-9._-] (경로 탈출 차단)
export const ASSET_FILE = "[A-Za-z0-9](?:(?!\\.\\.)[A-Za-z0-9._-])*";
// Liquid 는 Ruby 정규식(`\s` = ASCII 공백만)으로 파싱한다. JS 의 `\s` 는 NBSP·U+2003 등도 공백으로 봐서 Liquid 가 거부·다르게 읽는 입력을 통과시키므로, Liquid 구문을 다루는 정규식은 이 클래스를 쓴다.
export const LIQUID_WS = "[ \\t\\r\\n\\f\\v]";
export const liquidAssetSource = (slug) => `\\{\\{${LIQUID_WS}*'/assets/catblog/${esc(slug)}/(${ASSET_FILE})'${LIQUID_WS}*\\|${LIQUID_WS}*relative_url${LIQUID_WS}*\\}\\}`;
export const DEFAULT_BASEURL = "/Agent_Blog";
// 로컬 에셋 참조인지: Liquid 형식({{ '/assets/catblog/<slug>/<파일>' | relative_url }})이거나, Liquid 가 그것을 펼친 결과(<baseurl>/assets/catblog/<slug>/<파일>).
// 검증기는 Liquid 처리 뒤의 텍스트(kramdown 이 실제로 보는 것)를 스캔하므로 태그 속성값은 펼쳐진 형태로 들어온다.
export const localAssetFile = (value, slug, baseurl = DEFAULT_BASEURL) => {
  const v = String(value ?? "");
  return v.match(new RegExp(`^${liquidAssetSource(slug)}$`))?.[1] ?? v.match(new RegExp(`^${esc(baseurl)}/assets/catblog/${esc(slug)}/(${ASSET_FILE})$`))?.[1] ?? null;
};

// ---- class · id ----
// 콘텐츠에서 쓸 수 있는 class 토큰. 사이트 CSS 에는 position:fixed·z-index 를 쓰는 UI 클래스(.lightbox-overlay·.mobile-overlay·.site-header·.open …)가 있어서
// 콘텐츠가 그 이름을 쓰면 전체 화면 오버레이(클릭재킹·피싱 링크)·레이아웃 가로채기가 가능하다. 그래서 콘텐츠용으로 확인된 토큰만 허용하고 그 밖은 모두 거부한다.
// (mb-*·border 등 유틸리티 이름은 게시본 catblog29 가 쓰지만 사이트 CSS 에는 정의가 없는 무해한 이름이다. test/css-classes.test.mjs 가 CSS 와 대조해 허용 class 에 위험 선언이 걸리지 않았는지 확인한다.)
export const CONTENT_CLASSES = new Set(["screenshot", "info-box", "note", "tip", "warning", "mb-0", "mb-3", "mb-4", "mt-0", "border", "rounded-3", "list-unstyled", "gap-3"]);
export const LANG_CLASS = /^language-[A-Za-z0-9_+#.-]{1,30}$/;
// 렌더 결과에서만 나오는 class: kramdown(코드블록·각주·작업 목록)과 rouge(토큰 span 81종, rouge 3.30.0 의 shortname 전부)
export const RENDER_ONLY_CLASSES = new Set(["highlight", "highlighter-rouge", "footnote", "footnotes", "reversefootnote", "task-list", "task-list-item", "task-list-item-checkbox"]);
export const ROUGE_CLASSES = new Set("bp c c1 cd ch cm cp cpf cs dl err esc fm g gd ge gh gi gl go gp gr gs gt gu il k kc kd kn kp kr kt kv l ld m mb mf mh mi mo mx n na nb nc nd ne nf ni nl nn no nt nv nx o ow p pi py s s1 s2 sa sb sc sd se sh si sr ss sx vc vg vi vm w x".split(" "));
// class 속성값 판정. 사유 또는 null. rendered=true 이면 렌더 결과 전용 class 도 허용한다.
export function classIssue(value, { rendered = false } = {}) {
  const v = String(value);
  if (!/^[A-Za-z0-9_+#. -]{1,200}$/.test(v)) return "class 값에 허용되지 않은 문자가 있음";
  for (const t of v.split(/\s+/).filter(Boolean)) {
    if (CONTENT_CLASSES.has(t) || LANG_CLASS.test(t)) continue;
    if (rendered && (RENDER_ONLY_CLASSES.has(t) || ROUGE_CLASSES.has(t))) continue;
    return `class "${t.slice(0, 30)}" 는 허용되지 않음(사이트 UI 클래스를 쓰면 화면을 가로챌 수 있음). 허용: ${[...CONTENT_CLASSES].join(" ")} language-<언어>`;
  }
  return null;
}
// 레이아웃·스크립트가 id 로 찾는 요소(_layouts·_includes 의 id, getElementById) + 방어적으로 더한 이름. test/css-classes.test.mjs 가 레이아웃의 id 가 모두 여기에 있는지 확인한다.
export const RESERVED_IDS = new Set(["blog-search", "overlay", "search-results", "sidebar", "toc", "toc-widget", "mobile-overlay", "main-content", "site-sidebar", "mobile-menu-btn", "lightbox", "lightbox-overlay"]);
// id 판정. 반환 null | { msg, soft }. 원문 HTML 은 제목(h1~h6)에만 id 를 허용한다(kramdown 이 제목에 자동으로 붙이는 id 와 겹치지 않는 이름만).
// 렌더 결과에서는 제목의 자동 id 와 각주(sup#fnref:N·li#fn:N)만 허용한다. 레이아웃 예약 id 는 어디서든 거부한다.
export function idIssue(name, value, { legacy = false, rendered = false } = {}) {
  const v = String(value);
  if (!v) return { msg: "id 값이 비어 있음" };
  if (RESERVED_IDS.has(v.toLowerCase())) return { msg: `id="${v.slice(0, 30)}" 는 레이아웃이 쓰는 예약 id — 레이아웃 스크립트·스타일을 가로챌 수 있어 금지(제목 문구를 바꿀 것)` };
  const heading = /^h[1-6]$/.test(name);
  if (rendered) {
    if (heading) return /^[^\s"'<>&=`]{1,100}$/.test(v) ? null : { msg: `제목 id 형식 오류: ${v.slice(0, 30)}` };
    if ((name === "sup" || name === "li") && /^fn(?:ref)?:[A-Za-z0-9_-]{1,40}$/.test(v)) return null;
    return legacy ? null : { msg: `<${name}> 의 id 는 허용되지 않음(제목·각주 외)` };
  }
  if (!heading) return legacy ? { msg: "id 는 제목(h1~h6)에만 허용(이미 게시된 글이라 경고만)", soft: true } : { msg: "id 속성은 제목(h1~h6)에만 허용 — 다른 요소의 id 는 레이아웃 스크립트·스타일을 가로챌 수 있음" };
  return /^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(v) ? null : { msg: `id 형식 오류(영문으로 시작, 영숫자·_·-, 64자 이내): ${v.slice(0, 30)}` };
}

export const VALUE_RULES = {
  markdown: (v) => v === "1" || v === "0",
  loading: (v) => v === "lazy" || v === "eager",
  start: (v) => /^\d{1,4}$/.test(v), colspan: (v) => /^\d{1,2}$/.test(v), rowspan: (v) => /^\d{1,2}$/.test(v),
  align: (v) => /^(?:left|center|right)$/.test(v),
  open: (v) => v === "" || v === "open",
  "data-toc-skip": (v) => v === "",
  controls: (v) => v === "", muted: (v) => v === "", playsinline: (v) => v === "",
  preload: (v) => /^(?:none|metadata|auto)$/.test(v),
  alt: (v) => v.length <= 500 && !/[\u0000-\u001f\u007f]/.test(v),
  title: (v) => v.length <= 300 && !/[\u0000-\u001f\u007f]/.test(v),
};

// 시작 태그 하나를 판정한다. 반환 { errors: [], warnings: [] } (메시지 문자열). legacy=true 는 이미 게시된 글의 회귀 점검용이다.
export function tagIssues(tag, { slug, legacy = false, baseurl = DEFAULT_BASEURL } = {}) {
  const errors = [], warnings = [];
  const name = tag.name;
  let allowed = ELEMENTS[name] ?? (legacy ? LEGACY_ELEMENTS[name] : undefined);
  if (!allowed) {
    const dangerous = DANGEROUS.has(name);
    const hint = dangerous
      ? `<${name}> 요소 금지${name === "video" ? " — 영상은 일반 https 링크로 쓸 것" : name === "source" || name === "picture" || name === "track" ? " — check-images 가 이미지로 검사해 Pages 배포가 실패함" : ""}`
      : `<${name}> 은(는) 허용되지 않은 HTML 요소 — 꺾쇠 플레이스홀더(<tenant-id> 등)는 \`코드 스팬\` 으로 감싸거나 &lt; &gt; 로 쓸 것`;
    // legacy 는 알 수 없는 요소(게시본의 꺾쇠 플레이스홀더 `<client app name>` 등)를 경고로 낮춘다. 단 URL·스크립트·스타일을 실을 수 있는 속성은 legacy 에서도 오류다.
    if (legacy && !dangerous) {
      warnings.push(hint);
      for (const a of tag.attrs) if (/^on/.test(a.name) || ACTIVE_ATTRS.has(a.name)) errors.push(`<${name}> 에 허용되지 않은 속성: ${a.name}`);
      return { errors, warnings };
    }
    errors.push(hint);
    return { errors, warnings };
  }
  const seen = new Set();
  for (const a of tag.attrs) {
    const an = a.name;
    if (seen.has(an)) { errors.push(`<${name}> 속성 중복: ${an}`); continue; }
    seen.add(an);
    if (!allowed.includes(an)) { errors.push(`<${name}> 에 허용되지 않은 속성: ${an}${/^on/.test(an) ? " (이벤트 핸들러 금지)" : ""} (허용: ${allowed.join(" ") || "없음"})`); continue; }
    const v = a.value ?? "";
    // 값 안의 `<`·줄바꿈은 태그 경계를 흐려(여러 줄 속성값 안에 다른 태그를 숨기는 식) 검사기와 렌더러의 해석 차이를 만들 수 있다.
    if (/[<\n\r]/.test(v)) { errors.push(`<${name} ${an}> 값에 '<' 또는 줄바꿈 금지`); continue; }
    if (an === "class") { const why = classIssue(v); if (why) errors.push(`<${name}> ${why}`); continue; }
    if (an === "id") { const why = idIssue(name, v, { legacy }); if (why) (why.soft ? warnings : errors).push(`<${name}> ${why.msg}`); continue; }
    if (an === "onerror") { if (name !== "img" || !ONERROR_OK.has(a.value)) errors.push("onerror 는 표준 이미지 폴백(this.style.display='none';this.parentNode.classList.add('pending'))만 허용"); continue; }
    if (an === "style") { const why = styleIssue(v); if (why) errors.push(`style 속성 거부 — ${why}`); continue; }
    if (an === "src" && name === "img") { if (!localAssetFile(a.value, slug, baseurl)) errors.push(`<img src> 는 {{ '/assets/catblog/${slug}/<파일>' | relative_url }} 형식의 로컬 이미지만 허용(외부 이미지 금지): ${v.slice(0, 70)}`); continue; }
    if (name === "video" && (an === "src" || an === "poster")) { if (!VIDEO_HOST.test(v)) errors.push(`<video ${an}> 는 https://microsoft.github.io/mcscatblog/assets/ 아래만 허용: ${v.slice(0, 70)}`); continue; }
    if (an === "href") {
      if (!localAssetFile(a.value, slug, baseurl)) { const why = linkUrlIssue(v); if (why) errors.push(`<a href> ${why}: ${v.slice(0, 70)}`); }
      continue;
    }
    const rule = VALUE_RULES[an];
    if (!rule) { errors.push(`<${name} ${an}> 값 규칙이 없어 거부`); continue; }
    if (!rule(v)) errors.push(`<${name} ${an}="${v.slice(0, 40)}"> 값이 허용 형식이 아님`);
  }
  if (name === "img" && !seen.has("src")) errors.push("<img> 에 src 가 없음");
  return { errors, warnings };
}

// 마크다운 링크·참조 정의·자동 링크 목적지 판정(링크용). Liquid 로컬 에셋 형식은 허용. 사유 또는 null.
export function linkDestIssue(url, slug, baseurl = DEFAULT_BASEURL) {
  if (localAssetFile(url, slug, baseurl)) return null;
  return linkUrlIssue(url);
}
// 마크다운 이미지 목적지: 로컬 에셋 Liquid 형식만. 사유 또는 null.
export function imageDestIssue(url, slug, baseurl = DEFAULT_BASEURL) {
  return localAssetFile(url, slug, baseurl) ? null : `이미지는 {{ '/assets/catblog/${slug}/<파일>' | relative_url }} 형식의 로컬 이미지만 허용(외부 이미지 금지): ${String(url).slice(0, 70)}`;
}
export { classifyUrl };
