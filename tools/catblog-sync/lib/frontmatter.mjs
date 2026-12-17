// catblog-sync/lib/frontmatter.mjs — 엄격한 front matter 파서 (의존성 없음)
//
// 템플릿이 title·short_title·description·source_author·image 를 이스케이프 없이 출력하고(short_title 은 사이드바로 모든 페이지에 나감),
// permalink·redirect_from 같은 키는 사이트 동작을 바꾼다. 그래서 YAML 전체를 해석하지 않고 "최상위 한 줄 key: value" 만 받는다.
//   - 값은 큰따옴표 문자열(이스케이프는 \" 와 \\ 만) 또는 키별 맨 문자열(date 날짜·order 정수·lang en/ko)만 허용.
//   - 들여쓴 줄·빈 값·`>`/`|` 블록 스칼라·여러 줄 따옴표·작은따옴표·앵커/태그·중복 키·BOM·제어/양방향 문자는 오류.
//   - 첫 줄은 정확히 `---`, 닫는 줄도 정확히 `---` (Jekyll 은 `...`·뒤 공백도 종결로 보므로, 그런 줄은 키 줄이 아니라 오류가 되게 둔다).
// 반환: { fm, raw, keys, body, bodyStartLine, errors:[{line,msg}] } | null(front matter 자체가 없음)

const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u2028\u2029\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/;
const BARE = { date: /^\d{4}-\d{2}-\d{2}$/, order: /^\d+$/, lang: /^(?:en|ko)$/ };

export function parseFrontMatterStrict(text) {
  const errors = [];
  const E = (line, msg) => errors.push({ line, msg });
  let t = String(text);
  if (t.charCodeAt(0) === 0xfeff) { E(1, "BOM 금지"); t = t.slice(1); }
  t = t.replace(/\r\n/g, "\n");
  if (/\r/.test(t)) E(1, "단독 CR(\\r) 줄바꿈 금지 — LF 만 사용");
  const bad = t.match(CONTROL);
  if (bad) E(t.slice(0, bad.index).split("\n").length, `제어·양방향·보이지 않는 문자(U+${bad[0].codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}) 금지`);
  const lines = t.split("\n");
  if (lines[0] !== "---") return null;
  const end = lines.indexOf("---", 1);
  if (end < 0) return null;

  const fm = {}, raw = {}, keys = [];
  for (let i = 1; i < end; i++) {
    const line = lines[i], n = i + 1;
    if (line === "" || /^#/.test(line)) continue;
    if (/^[ \t]/.test(line)) { E(n, `들여쓴 줄 금지(중첩 값·여러 줄 값은 쓸 수 없음): ${JSON.stringify(line.slice(0, 50))}`); continue; }
    const kv = line.match(/^([a-z][a-z_]*):(?:[ ]+(.*))?$/);
    if (!kv) { E(n, `해석할 수 없는 줄(한 줄 \`key: "값"\` 만 허용): ${JSON.stringify(line.slice(0, 60))}`); continue; }
    const [, k, v = ""] = kv;
    if (Object.hasOwn(raw, k)) { E(n, `키 중복: ${k}`); continue; }
    keys.push(k); raw[k] = v;
    if (v === "") { E(n, `'${k}' 의 값이 비어 있거나 아래 줄에 이어짐 — 한 줄 값만 허용`); fm[k] = ""; continue; }
    if (v[0] === '"') {
      const m = v.match(/^"((?:[^"\\]|\\["\\])*)"$/);
      if (!m) { E(n, `'${k}' 값의 큰따옴표 문자열 형식 오류 — 한 줄로 닫고, 이스케이프는 \\" 와 \\\\ 만 허용, 뒤에 다른 문자·주석 금지`); fm[k] = v; continue; }
      fm[k] = m[1].replace(/\\(["\\])/g, "$1");
      continue;
    }
    if (BARE[k]?.test(v)) { fm[k] = v; continue; }
    E(n, `'${k}' 값은 큰따옴표로 감싸야 함${BARE[k] ? ` (따옴표 없이 쓸 수 있는 형식: ${k === "date" ? "YYYY-MM-DD" : k === "order" ? "정수" : "en 또는 ko"})` : ""}: ${JSON.stringify(v.slice(0, 40))}`);
    fm[k] = v;
  }
  return { fm, raw, keys, body: lines.slice(end + 1).join("\n"), bodyStartLine: end + 2, errors };
}
