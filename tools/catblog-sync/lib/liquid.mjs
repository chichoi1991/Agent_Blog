// catblog-sync/lib/liquid.mjs — Jekyll 이 본문에 하는 Liquid 처리를 이 파이프라인이 허용하는 구문 범위에서 흉내 낸다 (의존성 없음)
//
// Jekyll 은 kramdown 보다 먼저 본문을 Liquid 로 렌더한다. 허용하는 Liquid 는 둘뿐이다.
//   1) {% raw %} … {% endraw %}  — 태그 쌍은 지워지고 안쪽은 그대로 남는다
//   2) {{ '/assets/catblog/<slug>/<파일>' | relative_url }}  — <baseurl>/assets/catblog/<slug>/<파일> 로 펼쳐진다
// 마크다운 스캐너가 Liquid 이전 원문을 보면 kramdown 이 보는 텍스트와 달라진다. 예: 코드펜스 닫는 줄 "```{% raw %}{% endraw %}" 는 스캐너에게는 닫는 펜스가 아니지만
// kramdown 에게는 닫는 펜스라서, 코드 밖으로 나온 다음 줄의 <script> 가 그대로 출력된다. 그래서 스캐너에는 이 모듈이 만든 'Liquid 처리 뒤의 텍스트'를 넣는다.
// 정규식으로 `{% raw %}` 를 찾지 않고 Liquid 4.0.4 와 같은 규칙으로 토큰화한다: 왼쪽부터 `{%…%}`(첫 `%}` 까지) · `{{…}` + 선택적 두 번째 `}`(첫 `}` 까지) · 닫히지 않은 `{%`·`{{`.
// 그래서 `{{%raw%}` 처럼 `{` 바로 뒤의 `{%raw%}` 는 태그가 아니라 변수 토큰(Liquid 는 SyntaxError)이고, 공백 제어({%- -%})는 raw 태그가 아니다.
// 선형 시간이어야 한다: 입력이 PR 유래라 `{{` 가 수만 개 있어도 제곱 시간이 되지 않도록, 끝 표지를 한 번 못 찾으면 그 뒤에서도 찾지 않는다.
import { liquidAssetSource, DEFAULT_BASEURL } from "./policy.mjs";

// Liquid 의 TemplateParser(PartialTemplateParser | AnyStartingTag)와 같은 분할. 반환: { type: text|tag|var|stray, text, src }
function* tokenize(src) {
  const n = src.length;
  let i = 0, textFrom = 0, noTagEnd = false, noVarEnd = false;
  while (i < n) {
    const j = src.indexOf("{", i);
    if (j < 0 || j + 1 >= n) break;
    const c = src[j + 1];
    if (c !== "%" && c !== "{") { i = j + 1; continue; }
    let type = c === "%" ? "tag" : "var", end = -1;
    if (c === "%") { if (!noTagEnd) { const e = src.indexOf("%}", j + 2); if (e < 0) noTagEnd = true; else end = e + 2; } }
    else if (!noVarEnd) { const e = src.indexOf("}", j + 2); if (e < 0) noVarEnd = true; else end = e + 1 + (src[e + 1] === "}" ? 1 : 0); }
    if (end < 0) { type = "stray"; end = j + 2; }
    if (j > textFrom) yield { type: "text", text: src.slice(textFrom, j), src: textFrom };
    yield { type, text: src.slice(j, end), src: j };
    i = textFrom = end;
  }
  if (textFrom < n) yield { type: "text", text: src.slice(textFrom), src: textFrom };
}
// Liquid::Raw 가 종료 판정에 쓰는 FullTokenPossiblyInvalid(`\A(.*){%\s*(\w+)\s*(.*)?%}\z`)와 같은 결과: 토큰 안 '마지막' `{%` 중 뒤에 단어가 오는 것의 단어. 선형 시간.
function trailingTagWord(text) {
  for (let k = text.lastIndexOf("{%"); k >= 0; k = k === 0 ? -1 : text.lastIndexOf("{%", k - 1)) {
    const m = /^\{%\s*([A-Za-z0-9_]+)/.exec(text.slice(k, k + 80));
    if (m) return { word: m[1], at: k };
  }
  return null;
}

// 반환: { text, srcLine(viewLine), leftover: { snippet } | null, rawHazard: string | null }
//   text      Liquid 처리 뒤의 텍스트(raw 태그 삭제, 허용 에셋 표현은 URL 로 펼침)
//   srcLine   text 의 n 번째 줄(1부터)이 원문의 몇 번째 줄에서 시작하는지
//   leftover  raw 밖에 남은 허용되지 않은 Liquid(다른 태그·변수, 닫히지 않은 `{%`·`{{`, 짝 없는 endraw, 닫히지 않은 raw, 공백 제어)
//   rawHazard raw 안쪽에 `{% endraw … %}` 변형이 있으면 그 조각 — Liquid 는 그 자리에서 raw 를 끝내지만 정상 형태가 아니라 검증과 렌더가 어긋난다
export function liquidView(body, slug, baseurl = DEFAULT_BASEURL) {
  const src = String(body);
  const assetOnly = new RegExp(`^${liquidAssetSource(slug)}$`);
  const pieces = []; // { text, src, expanded? } — src 는 text 가 원문에서 시작하는 위치
  let leftover = null, rawHazard = null, inRaw = false, rawAt = -1;
  const flag = (at) => { if (!leftover) leftover = { snippet: src.slice(Math.max(0, at - 20), at + 40) }; };
  const push = (text, at, expanded = false) => { if (text) pieces.push(expanded ? { text, src: at, expanded: true } : { text, src: at }); };
  for (const t of tokenize(src)) {
    if (inRaw) {
      if (t.type === "tag") {
        const w = trailingTagWord(t.text);
        if (w?.word === "endraw") {
          if (/^\{%\s*endraw\s*%\}$/.test(t.text)) { inRaw = false; continue; } // 정상 종료 — 태그는 지워진다
          if (!rawHazard) rawHazard = t.text.slice(0, 30);
          push(t.text.slice(0, w.at), t.src); inRaw = false; continue; // Liquid 는 여기서 raw 를 끝낸다(앞부분은 본문)
        }
      }
      push(t.text, t.src); // raw 안은 토큰 종류와 무관하게 본문 텍스트
      continue;
    }
    if (t.type === "text") { push(t.text, t.src); continue; }
    if (t.type === "tag" && /^\{%\s*raw\s*%\}$/.test(t.text)) { inRaw = true; rawAt = t.src; continue; }
    const asset = t.type === "var" ? assetOnly.exec(t.text) : null;
    if (asset) { push(`${baseurl}/assets/catblog/${slug}/${asset[1]}`, t.src, true); continue; }
    flag(t.src);
    push(t.text, t.src);
  }
  if (inRaw) flag(rawAt); // 닫히지 않은 raw
  const text = pieces.map((p) => p.text).join("");
  // 줄 번호 대응(원문 줄 시작 위치를 이분 탐색)
  const starts = [0];
  for (let i = src.indexOf("\n"); i >= 0; i = src.indexOf("\n", i + 1)) starts.push(i + 1);
  const viewStarts = [pieces.length ? pieces[0].src : 0];
  for (const p of pieces) if (!p.expanded) for (let k = p.text.indexOf("\n"); k >= 0; k = p.text.indexOf("\n", k + 1)) viewStarts.push(p.src + k + 1);
  const lineOf = (off) => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= off) lo = mid; else hi = mid - 1; } return lo + 1; };
  const srcLine = (viewLine) => lineOf(viewStarts[Math.min(Math.max(viewLine, 1), viewStarts.length) - 1]);
  return { text, srcLine, leftover, rawHazard };
}
