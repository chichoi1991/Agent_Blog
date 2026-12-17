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
//   - 인라인 코드는 같은 줄 안에서 같은 길이의 백틱끼리만 짝지으며, 백슬래시로 이스케이프된 백틱은 여는 표식이 아니다. 줄 사이에 걸친 코드는 건너뛰지 않는다(더 엄격한 쪽).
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

    if (blank) para = "";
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

    const f = blank ? null : text.match(/^([ \t]*)(`{3,}|~{3,})(.*)$/);
    if (f) {
      const base = ctxNow() === "md" && !lazyCode && items.length ? items[items.length - 1].offset : 0;
      const rel = indentOf(f[1]) - base;
      if (rel >= 0 && rel <= 3) {
        const im = f[3].match(/^[ \t]*(\S+)?[ \t]*$/);
        if (!im) issue(lineNo, "fence-format", "코드펜스 여는 줄의 정보 문자열은 한 단어여야 함(그 외 형식은 kramdown 이 코드블록으로 보지 않아 내용이 본문으로 렌더됨)");
        else if (im[1] && !/^[A-Za-z0-9_+#.-]{1,30}$/.test(im[1])) issue(lineNo, "fence-format", "코드펜스 정보 문자열은 언어 이름([A-Za-z0-9_+#.-], 30자 이내)만 허용 — 이 값은 class 속성으로 출력됨");
        else if (ctxNow() === "raw") issue(lineNo, "fence-in-raw", "HTML 블록 안의 코드펜스 — 블록 요소에 markdown=\"1\" 이 없으면 kramdown 이 펜스를 해석하지 않고 내용을 HTML 로 그대로 출력함");
        else if (ctxNow() === "span") issue(lineNo, "fence-in-raw", "p·제목(h1~h6) 같은 요소는 markdown=\"1\" 이어도 인라인만 해석해 코드펜스가 코드로 렌더되지 않음 — div 등 블록 요소를 쓸 것");
        else {
          const ok = !lazyCode && (prevBlank || (prevMarker && items.length > 0 && items[items.length - 1].reliable));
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
          let k = j, found = -1;
          while (k < text.length) {
            if (text[k] === "`") { let e = k; while (text[e] === "`") e++; if (e - k === run) { found = e; break; } k = e; } else k++;
          }
          i = found >= 0 ? found : j;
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
          text += "\n" + lines[++li]; guard++; t = parseTagAt(text, i);
        }
        if (t.kind === "incomplete" && out.issues.at(-1)?.code === "tag-in-quote") break;
        if (t.kind === "incomplete") { issue(lineNo, "tag-unterminated", "HTML 태그가 닫히지 않음(`>` 없음)"); break; }
        if (t.kind === "special") { issue(lineNo, "special-markup", `HTML 주석·선언·처리 명령(<!, <?, </ 비정상) 금지 (${t.what})`); i = t.end; continue; }
        if (t.kind === "text") { i++; continue; }
        if (t.kind === "start") {
          const tag = { line: lineNo, name: t.name, attrs: t.attrs, ctx, selfClosing: t.selfClosing };
          out.tags.push(tag);
          if (t.selfClosing && !VOID_ELEMENTS.has(t.name)) issue(lineNo, "self-closing", `<${t.name}/> 자기닫힘 문법 금지(HTML 에서는 열린 요소로 해석됨) — <${t.name}></${t.name}> 로 쓸 것`);
          else if (!VOID_ELEMENTS.has(t.name) && !t.selfClosing) stack.push({ name: t.name, ctx: ctxFor(tag, ctx), line: lineNo });
        } else if (t.kind === "end") {
          if (VOID_ELEMENTS.has(t.name)) { issue(lineNo, "void-end-tag", `</${t.name}> — 빈 요소에는 닫는 태그가 없음`); }
          else if (stack.length && stack[stack.length - 1].name === t.name) stack.pop();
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
        while (j < text.length && /\s/.test(text[j])) j++;
        let url;
        if (text.startsWith("{{", j)) { const e = text.indexOf("}}", j + 2); url = e < 0 ? text.slice(j) : text.slice(j, e + 2); }
        else if (text[j] === "<") { const e = text.indexOf(">", j + 1); url = e < 0 ? text.slice(j + 1) : text.slice(j + 1, e); }
        else { let e = j; while (e < text.length && !/[\s)]/.test(text[e])) e++; url = text.slice(j, e); }
        const ctxText = paraTail + text;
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
    prevBlank = blank; prevMarker = isMarker;
    if (out.issues.length >= MAX_ISSUES) { issue(lineNo, "too-many-issues", "구조 문제가 너무 많아 이후는 검사하지 않음"); break; }
  }
  if (fence) issue(fence.line, "fence-unclosed", "코드펜스가 닫히지 않음");
  if (stack.length) issue(stack[stack.length - 1].line, "unclosed-element", `<${stack[stack.length - 1].name}> 요소가 닫히지 않음`);
  return out;
}
