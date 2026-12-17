// catblog-sync/lib/bodyscan.mjs — 마크다운 본문에서 "브라우저에 HTML 로 나갈 수 있는 구문"을 kramdown(GFM) 해석에 맞춰 찾아낸다 (의존성 없음)
//
// 줄 단위로 읽으며 코드펜스·인라인 코드·HTML 요소 중첩(raw 블록)·목록 항목을 추적하고, 그 밖의 영역에서 태그·링크·kramdown 전용 구문을 사실(fact)로 모은다.
// 정책(어떤 태그·속성·URL 이 허용되는가)은 여기에 없고 validate.mjs/lib/policy.mjs 가 판정한다.
//
// 설계 원칙: "코드로 보고 건너뛰는" 판정은 kramdown 이 확실히 코드로 볼 때만 한다. 모호하면 코드가 아닌 것으로 보고 내용을 전부 검사한다(fail-closed).
// 실제 kramdown 2.4.0(GFM, GitHub Pages 가 쓰는 버전)으로 측정해 확인한 규칙이다.
//   - 코드펜스: 앞 줄이 빈 줄(또는 본문 시작)일 때만 펜스로 인정한다. 문단·인용문·들여쓴 코드블록 바로 뒤의 줄은 "게으른 이어쓰기"로 해석될 수 있어
//     펜스로 보이는 줄이 실제로는 본문일 수 있다(그 안의 <script> 가 그대로 출력됨). 목록 항목 첫 줄 바로 뒤의 펜스는 그 항목이 믿을 만할 때만 인정한다.
//     펜스는 0~3칸 들여쓴 줄이며 목록 항목 안에서는 항목 내용 들여쓰기를 기준으로 한다. 정보 문자열은 한 단어여야 한다.
//   - 들여쓴 코드블록(4칸 이상)은 빈 줄 없이 이어지는 들여쓰지 않은 줄까지 삼킨다 → 그 구간에서는 펜스·목록을 인정하지 않는다.
//   - 요소 내용 모델: 블록 요소(div·details·section·figure·figcaption·blockquote·li …)는 markdown="1" 이면 블록 마크다운을 해석(펜스 O), p·h1~h6·dt·th·caption 은 인라인만 해석(펜스 X),
//     table·tr·ul·ol·pre 등은 markdown="1" 이어도 raw. 속성이 없으면 블록 요소는 raw 이다. raw 안에서는 코드 스팬도 건너뛰지 않고 전부 검사한다.
//   - 인라인 코드(kramdown 2.4.0 parse_codespan): 길이 1 인 백틱이 앞이 공백(또는 글 맨 앞)이고 뒤도 공백이면 코드가 아니라 글자 그대로다. 그 밖에는 여는 백틱 열과 '같은 문자열의 첫 출현'이 닫는 짝이다
//     (더 긴 백틱 열의 일부여도 됨). 백슬래시로 이스케이프된 백틱은 여는 표식이 아니고, 링크 목적지(`](…)`) 안의 백틱도 여는 표식이 아니다.
//     같은 줄에 닫는 짝이 없으면 kramdown 은 뒷줄에서 찾을 수 있으므로(그 사이는 코드) 그 문단에서는 이후의 코드 스팬 해석을 확신할 수 없다 → 건너뛰지 않고 전부 검사한다(더 엄격한 쪽, 빈 줄에서 초기화).
//   - 입력은 PR 유래라 시간을 제한한다: 링크 목적지 스캔 상한(2KB)·줄 길이 상한(20KB)·이슈 상한(300).
import { parseTagAt } from "./html.mjs";

// kramdown 의 HTML_SPAN_ELEMENTS (줄 맨 앞에 와도 블록으로 보지 않는 인라인 요소)
const SPAN_ELEMENTS = new Set(["a", "abbr", "acronym", "b", "big", "bdo", "br", "button", "cite", "code", "del", "dfn", "em", "i", "img", "input", "ins", "kbd", "label", "mark", "option", "q", "rb", "rbc", "rp", "rt", "rtc", "ruby", "samp", "select", "small", "span", "strong", "sub", "sup", "textarea", "time", "tt", "u", "var"]);
// 내용을 마크다운으로 해석하지 않는 요소(markdown="1" 이 있어도 raw)
const RAW_MODEL = new Set(["script", "style", "math", "option", "textarea", "pre", "code", "kbd", "samp", "var"]);
// markdown="1" 일 때 블록 마크다운(펜스·목록 포함)을 해석하는 요소 / 인라인만 해석하는 요소 — kramdown 2.4.0 으로 측정한 결과. 목록에 없는 요소는 raw 로 본다.
const BLOCK_MD = new Set(["div", "details", "section", "figure", "figcaption", "blockquote", "li", "dd", "dl", "article", "aside", "nav", "main", "header", "footer", "address", "fieldset", "summary"]);
const SPAN_MD = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "dt", "th", "caption"]);
export const VOID_ELEMENTS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);

const MAX_TAG_LINES = 40;
const MAX_LINE = 20000; // 코드펜스 밖 한 줄의 길이 상한
const MAX_DEST_SCAN = 2048; // 링크 목적지·title 스캔 상한 — 상한이 없으면 `[a](` 가 한 줄에 수만 번 있는 입력이 제곱 시간이 된다
const RUBY_WS = /[ \t\r\n\f\v]/; // kramdown(Ruby) 의 \s — JS 의 \s 보다 좁다
// from 부터 cap 글자 안에서 token 을 찾는다(상한 밖의 탐색 비용을 쓰지 않는다). 없으면 -1.
const findWithin = (text, token, from, cap = MAX_DEST_SCAN) => { const rel = text.slice(from, from + cap + token.length).indexOf(token); return rel < 0 ? -1 : from + rel; };
// `](` 바로 뒤 위치 j 에서 시작하는 링크 목적지(+title)의 끝(닫는 `)` 다음). 같은 줄에서 닫히지 않거나 상한을 넘으면 -1.
// 닫히지 않은 목적지는 kramdown 이 다음 줄까지 이어 읽는다 — 줄바꿈은 URL 에서 지워지므로 `[x](javascr⏎ipt:alert(1))` 가 javascript: 링크가 된다(줄 단위 검사는 "javascr" 만 본다).
function linkDestEnd(text, j) {
  const limit = Math.min(text.length, j + MAX_DEST_SCAN);
  let k = j, depth = 1;
  while (k < limit && /\s/.test(text[k])) k++;
  if (text[k] === "<") { const e = findWithin(text, ">", k + 1); if (e < 0) return -1; k = e + 1; }
  for (; k < limit; k++) {
    const ch = text[k];
    if (ch === "(") depth++;
    else if (ch === ")") { if (--depth === 0) return k + 1; }
    else if (ch === '"' || ch === "'") { const e = findWithin(text, ch, k + 1); if (e < 0 || e >= limit) return -1; k = e; }
  }
  return -1;
}
const MAX_ISSUES = 300; // 문제가 이만큼 쌓이면 더 읽지 않는다(입력이 PR 유래라 시간·메모리를 제한)
const indentOf = (s) => { let n = 0; for (const ch of s) { if (ch === " ") n++; else if (ch === "\t") n += 4 - (n % 4); else break; } return n; };

// 문맥: "md"(블록 마크다운) · "span"(인라인만) · "raw"(마크다운 해석 없음)
function ctxFor(tag, parentCtx) {
  if (RAW_MODEL.has(tag.name)) return "raw";
  const md = tag.attrs.find((a) => a.name === "markdown")?.value ?? null;
  if (md === "1" || md === "block" || md === "span") return BLOCK_MD.has(tag.name) ? "md" : SPAN_MD.has(tag.name) ? "span" : SPAN_ELEMENTS.has(tag.name) && parentCtx !== "raw" ? parentCtx : "raw";
  if (md === "0") return "raw";
  if (SPAN_ELEMENTS.has(tag.name) && parentCtx !== "raw") return parentCtx;
  return "raw";
}

// `]` 위치(closeIdx)와 짝이 맞는 `[` 의 위치(중첩 대괄호 고려). 없으면 -1, 탐색 상한(MAX_BRACKET_SCAN 글자)을 넘으면 -2(의심 — 호출자는 이미지로 취급).
const MAX_BRACKET_SCAN = 4000;
function matchingBracket(text, closeIdx) {
  let depth = 0;
  for (let k = closeIdx; k >= 0; k--) {
    if (closeIdx - k > MAX_BRACKET_SCAN) return -2;
    if (text[k] === "]") depth++;
    else if (text[k] === "[") { depth--; if (depth === 0) return k; }
  }
  return -1;
}

// body: front matter 를 뺀 본문(LF). opts.legacy: 이미 게시된 글의 회귀 점검용 — 앞 줄 규칙을 어긴 펜스도 펜스로 보되 issue(fence-no-blank)는 남긴다.
// 반환: { issues, tags, links, refDefs, autolinks, fences }
//   issues   [{ line, code, msg }]  구조적 문제(정책과 무관하게 항상 오류)
//   tags     [{ line, name, attrs, ctx, selfClosing }]  코드 밖에서 발견한 시작 태그(ctx: 그 태그가 놓인 문맥)
//   links    [{ line, url, image }]  인라인 링크·이미지 `](url)` 의 목적지
//   refDefs  [{ line, url }]         참조형 링크 정의 `[id]: url`
//   autolinks[{ line, url }]         `<https://…>` 자동 링크
//   fences   [{ line, endLine, info }]
export function scanBody(body, { legacy = false } = {}) {
  const lines = String(body).split(/\r?\n/);
  const out = { issues: [], tags: [], links: [], refDefs: [], autolinks: [], fences: [] };
  const issue = (line, code, msg) => { if (out.issues.length < MAX_ISSUES) out.issues.push({ line, code, msg }); };
  const stack = [];
  const ctxNow = () => (stack.length ? stack[stack.length - 1].ctx : "md");
  const items = []; // 열린 목록 항목 [{ offset, reliable }] — 항목 안의 펜스는 항목 내용 들여쓰기(offset)를 기준으로 0~3칸 들여쓴 줄만 펜스로 인정한다
  let fence = null;
  let para = ""; // 현재 문단의 앞선 줄들(링크 텍스트가 여러 줄에 걸칠 때 `![` 와 `](` 의 짝을 찾기 위함)
  let prevBlank = true, prevMarker = false, lazyCode = false;
  let codeUncertain = false; // 같은 문단의 앞선 줄에 닫는 짝이 없는 백틱이 있었다 → 이후 코드 스팬 해석을 확신할 수 없음(빈 줄에서 초기화)

  for (let li = 0; li < lines.length; li++) {
    let text = lines[li];
    const lineNo = li + 1;
    const blank = text.trim() === "";
    const ind = indentOf(text);

    if (fence) {
      if (!blank && ind < fence.base) { // 항목 밖으로 나온 줄 — kramdown 은 항목을 끝내므로 이 펜스는 닫히지 않은 것
        issue(fence.line, "fence-dedent", "목록 항목 안 코드펜스의 줄이 항목 들여쓰기보다 덜 들여써짐 — 펜스가 항목 안에서 닫히지 않음(내용이 본문으로 렌더됨)");
        fence = null;
      } else {
        const m = text.match(/^[ \t]*(`{3,}|~{3,})[ \t]*$/);
        if (m && m[1][0] === fence.ch && m[1].length >= fence.len && ind - fence.base <= 3) { out.fences.push({ line: fence.line, endLine: lineNo, info: fence.info }); fence = null; para = ""; }
        prevBlank = false; prevMarker = false;
        continue;
      }
    }

    if (blank) { para = ""; codeUncertain = false; }
    if (text.length > MAX_LINE) {
      issue(lineNo, "line-too-long", `줄이 ${MAX_LINE}자를 넘음 — 줄바꿈으로 나눌 것(코드펜스 안은 제외)`);
      prevBlank = false; prevMarker = false; para = "";
      continue;
    }
    if (!blank) {
      if (ctxNow() === "md") {
        // 들여쓴 코드블록 추적: 빈 줄/본문 시작 뒤 4칸 이상 들여쓴 줄에서 시작하고, 빈 줄 뒤 들여쓰지 않은 줄이 나올 때까지 이어진다.
        if (lazyCode) { if (ind < 4 && prevBlank) lazyCode = false; }
        else if (ind >= 4 && items.length === 0 && prevBlank) lazyCode = true;
      } else lazyCode = false;
    }

    let isMarker = false;
    if (!blank && ctxNow() === "md" && !lazyCode) {
      const lm = text.match(/^([ \t]*)([-*+]|\d{1,9}[.)])([ \t]+)\S/);
      if (lm) {
        isMarker = true;
        const markerIndent = indentOf(lm[1]);
        while (items.length && items[items.length - 1].offset > markerIndent) items.pop();
        const gap = indentOf(lm[3]);
        items.push({ offset: markerIndent + lm[2].length + (gap >= 5 ? 1 : gap), reliable: prevBlank || items.length > 0 });
      } else if (prevBlank) while (items.length && items[items.length - 1].offset > ind) items.pop();
      // 빈 줄 없이 이어지는 덜 들여쓴 줄은 항목 문단의 "게으른 이어쓰기"라 kramdown 이 항목을 닫지 않는다 → 항목을 유지한다(빈 줄 뒤의 덜 들여쓴 줄만 목록을 끝냄).
    }

    // 인용문(>)·목록 표식과 같은 줄에서 시작하는 코드펜스: kramdown 은 표식 뒤 내용을 블록으로 읽어 펜스로 해석하지만(정보 문자열도 class 로 출력) 스캐너의 펜스 판정은 줄 맨 앞만 본다 → 해석이 갈리므로 금지.
    if (!blank && /^[ \t]*(?:>[ \t]*|[-*+][ \t]+|\d{1,9}[.)][ \t]+)+(?:`{3,}|~{3,})/.test(text)) issue(lineNo, "fence-on-marker", "인용문(>)·목록 표식과 같은 줄에서 시작하는 코드펜스 금지 — 표식 줄 다음의 별도 줄에 쓸 것(kramdown 과 검증기의 해석이 갈림)");
    const f = blank ? null : text.match(/^([ \t]*)(`{3,}|~{3,})(.*)$/);
    if (f) {
      let base = ctxNow() === "md" && !lazyCode && items.length ? items[items.length - 1].offset : 0;
      let rel = indentOf(f[1]) - base, dedented = false;
      // 열린 목록 항목보다 덜 들여쓴 펜스 표식(앞 빈 줄 없음)은 항목의 게으른 이어쓰기가 아니라 kramdown 이 항목을 끝내고 읽는 최상위 펜스일 수 있다 → 최상위 펜스 후보로 보고
      // 앞 빈 줄 규칙·정보 문자열 규칙에 걸리게 한다(그냥 지나치면 정보 문자열(class 로 출력됨) 검사가 빠진다).
      if (rel < 0 && !prevBlank) { base = 0; rel = indentOf(f[1]); dedented = true; }
      if (rel >= 0 && rel <= 3) {
        const im = f[3].match(/^[ \t]*(\S+)?[ \t]*$/);
        if (!im) issue(lineNo, "fence-format", "코드펜스 여는 줄의 정보 문자열은 한 단어여야 함(그 외 형식은 kramdown 이 코드블록으로 보지 않아 내용이 본문으로 렌더됨)");
        else if (im[1] && !/^[A-Za-z0-9_+#.-]{1,30}$/.test(im[1])) issue(lineNo, "fence-format", "코드펜스 정보 문자열은 언어 이름([A-Za-z0-9_+#.-], 30자 이내)만 허용 — 이 값은 class 속성으로 출력됨");
        else if (ctxNow() === "raw") issue(lineNo, "fence-in-raw", "HTML 블록 안의 코드펜스 — 블록 요소에 markdown=\"1\" 이 없으면 kramdown 이 펜스를 해석하지 않고 내용을 HTML 로 그대로 출력함");
        else if (ctxNow() === "span") issue(lineNo, "fence-in-raw", "p·제목(h1~h6) 같은 요소는 markdown=\"1\" 이어도 인라인만 해석해 코드펜스가 코드로 렌더되지 않음 — div 등 블록 요소를 쓸 것");
        else {
          const ok = !lazyCode && (prevBlank || (!dedented && prevMarker && stack.length === 0 && items.length > 0 && items[items.length - 1].reliable)); // 항목 첫 줄 바로 뒤의 펜스 예외는 항목 안(들여쓰기가 항목 내용 이상)이고 열린 HTML 요소가 없을 때만
          if (!ok) issue(lineNo, "fence-no-blank", "코드펜스 앞에는 빈 줄이 필요함(문단·인용문·들여쓴 코드블록 바로 뒤의 펜스는 kramdown 이 코드로 보지 않을 수 있어 내용이 본문으로 렌더될 수 있음)");
          if (ok || legacy) { fence = { ch: f[2][0], len: f[2].length, line: lineNo, info: im[1] || "", base }; para = ""; prevBlank = false; prevMarker = false; continue; }
        }
      }
    }

    // 참조형 링크 정의: 들여쓰기·인용문(>)·목록 표식(-, *, +, 1.) 접두 안에 있어도 모두 본다(kramdown 은 항목·인용문 내용을 벗겨서 정의로 읽는다).
    const rd = text.match(/^(?:[ \t]*(?:>|[-*+](?=[ \t])|\d{1,9}[.)](?=[ \t])))*[ \t]*\[[^\]\n]+\]:[ \t]*(?:<([^>\n]*)>|(\S+))/);
    if (rd) out.refDefs.push({ line: lineNo, url: rd[1] ?? rd[2] });

    const paraTail = para.length > MAX_BRACKET_SCAN ? para.slice(-MAX_BRACKET_SCAN) : para; // 앞쪽 `[` 를 찾는 데 필요한 최근 구간만 쓴다(긴 문단에서 제곱 시간이 되지 않도록)
    const paraBase = paraTail.length;
    let noCodeUntil = 0; // `](` 뒤 링크 목적지(+title) 구간의 끝 — 그 안의 백틱은 코드 스팬을 열지 않는다(kramdown 은 이 구간을 스팬으로 해석하지 않으므로, 열면 뒤의 live 텍스트를 가린다)
    let ctxCache = null, ctxCacheFor = null;
    const ctxOf = () => { if (ctxCacheFor !== text) { ctxCache = paraTail + text; ctxCacheFor = text; } return ctxCache; }; // `](` 마다 문자열을 이어 붙이면 제곱 시간
    let i = 0;
    while (i < text.length) {
      const ctx = ctxNow();
      const c = text[i];
      if (ctx !== "raw") {
        if (c === "\\") { const d = text[i + 1]; i += d === "\\" || d === "`" ? 2 : 1; continue; }
        if (c === "`") {
          let j = i;
          while (text[j] === "`") j++;
          const run = j - i;
          // kramdown 2.4.0 parse_codespan: 길이 1 인 백틱이 앞이 공백(또는 글 맨 앞)이고 뒤도 공백이면 코드 스팬이 아니라 글자 그대로다.
          const prevWs = i === 0 || RUBY_WS.test(text[i - 1]), nextWs = j >= text.length || RUBY_WS.test(text[j]);
          if (run === 1 && prevWs && nextWs) { i = j; continue; }
          // 닫는 짝은 '같은 백틱 문자열의 첫 출현'이다. 이 줄에 없으면 kramdown 은 뒷줄에서 찾을 수 있어 확신할 수 없다 → 그 문단에서는 건너뛰지 않는다.
          if (!codeUncertain && i >= noCodeUntil) {
            const found = text.indexOf("`".repeat(run), j);
            if (found >= 0) { i = found + run; continue; }
            codeUncertain = true;
          }
          i = j;
          continue;
        }
      }
      if (c === "<") {
        const au = text.slice(i).match(/^<((?:https:\/\/|mailto:)[^\s<>"'`]+)>/);
        if (au) { out.autolinks.push({ line: lineNo, url: au[1] }); i += au[0].length; continue; }
        let t = parseTagAt(text, i);
        let guard = 0;
        while (t.kind === "incomplete" && li + 1 < lines.length && guard < MAX_TAG_LINES) {
          // 인용문 안에서는 kramdown 이 줄마다 `>` 접두를 벗긴 뒤 태그를 읽으므로, 이어지는 줄의 `>` 를 속성 경계로 오해하면 해석이 갈린다 → 거부.
          if (/^[ \t]*>/.test(lines[li + 1])) { issue(lineNo, "tag-in-quote", "인용문(>) 안에서 여러 줄에 걸친 HTML 태그 금지 — 태그를 한 줄로 쓸 것"); break; }
          if (lines[li + 1].length > MAX_LINE) { issue(lineNo, "line-too-long", `줄이 ${MAX_LINE}자를 넘음 — 줄바꿈으로 나눌 것`); break; }
          text += "\n" + lines[++li]; guard++; t = parseTagAt(text, i);
        }
        if (t.kind === "incomplete" && (out.issues.at(-1)?.code === "tag-in-quote" || out.issues.at(-1)?.code === "line-too-long")) break;
        if (t.kind === "incomplete") { issue(lineNo, "tag-unterminated", "HTML 태그가 닫히지 않음(`>` 없음)"); break; }
        if (t.kind === "special") { issue(lineNo, "special-markup", `HTML 주석·선언·처리 명령(<!, <?, </ 비정상) 금지 (${t.what})`); i = t.end; continue; }
        if (t.kind === "text") { i++; continue; }
        if (t.kind === "start") {
          const tag = { line: lineNo, name: t.name, attrs: t.attrs, ctx, selfClosing: t.selfClosing };
          out.tags.push(tag);
          if (lazyCode) { /* 들여쓴 코드블록 후보 안의 태그: 기록(정책 검사)만 — 요소 문맥을 바꾸면 이후 줄의 코드 스팬 판단이 틀어진다 */ }
          else if (t.selfClosing && !VOID_ELEMENTS.has(t.name)) issue(lineNo, "self-closing", `<${t.name}/> 자기닫힘 문법 금지(HTML 에서는 열린 요소로 해석됨) — <${t.name}></${t.name}> 로 쓸 것`);
          else if (!VOID_ELEMENTS.has(t.name) && !t.selfClosing) {
            // raw 내용 모델 요소(pre·script·textarea …) 안은 kramdown 이 파싱하지 않고 그대로 출력한다 — 자손의 markdown="1" 도 문맥을 바꾸지 못한다(코드 스팬·목록 해석으로 뒤의 태그를 가리면 안 됨).
            const inRaw = stack.length > 0 && stack[stack.length - 1].rawModel;
            // markdown="1" 블록 요소는 시작·끝 태그가 각자 한 줄을 차지해야 한다 — 같은 줄에 내용이 붙으면(`<div markdown="1">내용</div>`, `<figure><img><figcaption markdown="1">캡션</figcaption></figure>`)
            // kramdown 은 끝 태그를 요소의 끝으로 읽지 않고 글자(&lt;/div&gt;)로 남겨 요소가 계속 열려 있게 되며, 그 뒤의 본문이 그 요소 안으로 말려 들어가거나 raw(코드 스팬도 검사 없이 그대로 출력)가 된다.
            // 스캐너는 요소가 닫혔다고 보므로 해석이 갈린다(실제로 게시본 catblog22 의 figcaption 14곳이 이렇게 깨져 있다). p·제목·dt·th 같은 인라인 전용 요소는 해당 없음.
            const mdAttr = tag.attrs.find((a) => a.name === "markdown")?.value;
            const mdBlock = BLOCK_MD.has(t.name) && (mdAttr === "1" || mdAttr === "block");
            if (mdBlock && text.slice(t.end).trim() !== "") issue(lineNo, "md-block-inline", `<${t.name} markdown="${mdAttr}"> 시작 태그 뒤에 같은 줄 내용이 있음 — 블록 요소의 시작·끝 태그는 각자 한 줄에 쓸 것(kramdown 이 끝 태그를 짝으로 읽지 않아 이후 내용이 raw 로 출력될 수 있음)`);
            stack.push({ name: t.name, ctx: inRaw ? "raw" : ctxFor(tag, ctx), line: lineNo, rawModel: inRaw || RAW_MODEL.has(t.name), mdBlock });
          }
        } else if (t.kind === "end") {
          if (lazyCode) { /* 코드블록 후보 안의 닫는 태그는 짝을 보지 않는다 */ }
          else if (VOID_ELEMENTS.has(t.name)) { issue(lineNo, "void-end-tag", `</${t.name}> — 빈 요소에는 닫는 태그가 없음`); }
          else if (stack.length && stack[stack.length - 1].name === t.name) {
            if (stack[stack.length - 1].mdBlock && !/^[ \t]*(?:>[ \t]*)*$/.test(text.slice(0, i))) issue(lineNo, "md-block-inline", `</${t.name}> 앞에 같은 줄 내용이 있음 — markdown="1" 블록 요소의 끝 태그는 한 줄을 차지해야 함(kramdown 이 짝으로 읽지 않을 수 있음)`);
            stack.pop();
          }
          else {
            issue(lineNo, "mismatched-end", `</${t.name}> 가 열린 요소와 짝이 맞지 않음${stack.length ? ` (열린 요소: <${stack[stack.length - 1].name}> ${stack[stack.length - 1].line}행)` : ""}`);
            const idx = stack.map((e) => e.name).lastIndexOf(t.name);
            if (idx >= 0) stack.length = idx;
          }
        }
        i = t.end;
        continue;
      }
      if (c === "]" && text[i + 1] === "(") {
        let j = i + 2;
        while (j < text.length && j - i < MAX_DEST_SCAN && /\s/.test(text[j])) j++;
        let url, tooLong = false;
        if (text.startsWith("{{", j)) { const e = findWithin(text, "}}", j + 2); if (e < 0) { tooLong = true; url = text.slice(j, j + MAX_DEST_SCAN); } else url = text.slice(j, e + 2); }
        else if (text[j] === "<") { const e = findWithin(text, ">", j + 1); if (e < 0) { tooLong = true; url = text.slice(j + 1, j + 1 + MAX_DEST_SCAN); } else url = text.slice(j + 1, e); }
        else { let e = j; while (e < text.length && e - j < MAX_DEST_SCAN && !/[\s)]/.test(text[e])) e++; tooLong = e - j >= MAX_DEST_SCAN; url = text.slice(j, e); }
        if (tooLong) issue(lineNo, "url-too-long", `링크 목적지가 ${MAX_DEST_SCAN}자를 넘거나 닫히지 않음 — 짧게 쓸 것`);
        const de = linkDestEnd(text, i + 2);
        noCodeUntil = Math.max(noCodeUntil, de < 0 ? text.length : de);
        if (de < 0 && !tooLong) issue(lineNo, "multi-line-link", "링크 목적지가 같은 줄에서 닫히지 않음 — 여러 줄에 걸친 목적지는 줄바꿈이 URL 에서 지워져(javascr⏎ipt:) 검증과 렌더가 어긋남. 한 줄로 쓰거나 `(` 앞을 \\\\ 로 이스케이프할 것");
        const ctxText = ctxOf();
        const sb = matchingBracket(ctxText, paraBase + i);
        out.links.push({ line: lineNo, url, image: sb === -2 || (sb > 0 && ctxText[sb - 1] === "!") });
        i += 2;
        continue;
      }
      if (c === "!" && text[i + 1] === "[") {
        let depth = 0, e = -1;
        for (let k = i + 1; k < text.length && k - i <= MAX_BRACKET_SCAN; k++) { if (text[k] === "[") depth++; else if (text[k] === "]") { depth--; if (depth === 0) { e = k; break; } } }
        if (e < 0) issue(lineNo, "ref-image", "이미지 구문(![alt](…))의 alt 는 한 줄 안에서 닫아야 함");
        else if (text[e + 1] !== "(") issue(lineNo, "ref-image", "참조형 이미지(![alt][id]) 금지 — ![alt]({{ '/assets/catblog/<slug>/<파일>' | relative_url }}) 로 쓸 것");
      }
      if (c === "{" && (text[i + 1] === ":" || text[i + 1] === "#")) { issue(lineNo, "kramdown-syntax", "kramdown 전용 구문({: IAL·{:: 확장·{#id}) 금지 — 임의 속성·원본 HTML 이 출력될 수 있음"); i += 2; continue; }
      if (c === "$" && text[i + 1] === "$") { issue(lineNo, "math", "수식 구문($$) 금지 — 코드 예시는 코드펜스 안에 둘 것"); i += 2; continue; }
      i++;
    }
    para += text + "\n";
    if (para.length > 2 * MAX_BRACKET_SCAN) para = para.slice(-MAX_BRACKET_SCAN); // 뒤쪽만 쓰므로 무한정 늘리지 않는다
    prevBlank = blank; prevMarker = isMarker;
    if (out.issues.length >= MAX_ISSUES) { issue(lineNo, "too-many-issues", "구조 문제가 너무 많아 이후는 검사하지 않음"); break; }
  }
  if (fence) issue(fence.line, "fence-unclosed", "코드펜스가 닫히지 않음");
  if (stack.length) issue(stack[stack.length - 1].line, "unclosed-element", `<${stack[stack.length - 1].name}> 요소가 닫히지 않음`);
  return out;
}
