// catblog-sync/lib/html.mjs — HTML 태그 토크나이저와 URL 정규화 (의존성 없음)
// 정규식 대신 HTML5 토크나이저 규칙(태그명·속성 구분자·따옴표·`/` 구분자·개행)을 따라 태그를 읽는다.
// `<img src=x/onerror=…>`·`<svg/onload=…>`·`"onerror=` 처럼 정규식이 놓치는 형태를 브라우저가 보는 그대로 판정하기 위함이다.
// 이 모듈은 "무엇이 태그이고 속성인가"만 알려 준다. 허용 여부 정책은 validate.mjs 가 정한다.

const WS = new Set([" ", "\t", "\n", "\f", "\r"]);
const isAlpha = (c) => c !== undefined && /[A-Za-z]/.test(c);
const lower = (s) => s.replace(/[A-Z]/g, (c) => c.toLowerCase());

// 반환: { kind: "text" } | { kind: "special", what } | { kind: "start"|"end", name, attrs, selfClosing, end } | { kind: "incomplete" }
//   attrs: [{ name, value }]  value 는 문자열(원문, 문자 참조 미해제) 또는 null(값 없음)
//   end: 태그 다음 위치. incomplete = `>` 로 닫히지 않고 입력이 끝남(호출자가 다음 줄을 이어 붙여 재시도).
export function parseTagAt(s, i) {
  const c1 = s[i + 1];
  if (c1 === undefined) return { kind: "text" };
  if (c1 === "!") {
    const what = s.startsWith("<!--", i) ? "comment" : /^<!doctype/i.test(s.slice(i, i + 10)) ? "doctype" : s.startsWith("<![CDATA[", i) ? "cdata" : "bogus-comment";
    const gt = s.indexOf(">", i + 2);
    return { kind: "special", what, end: gt < 0 ? s.length : gt + 1 };
  }
  if (c1 === "?") { const gt = s.indexOf(">", i + 2); return { kind: "special", what: "processing-instruction", end: gt < 0 ? s.length : gt + 1 }; }
  let j = i + 1, isEnd = false;
  if (c1 === "/") {
    const c2 = s[i + 2];
    if (c2 === ">") return { kind: "special", what: "empty-end-tag", end: i + 3 };
    if (!isAlpha(c2)) { const gt = s.indexOf(">", i + 2); return { kind: "special", what: "bogus-comment", end: gt < 0 ? s.length : gt + 1 }; }
    isEnd = true; j = i + 2;
  } else if (!isAlpha(c1)) return { kind: "text" };

  const n = s.length;
  const nameStart = j;
  while (j < n && !WS.has(s[j]) && s[j] !== "/" && s[j] !== ">") j++;
  const name = lower(s.slice(nameStart, j));
  const attrs = [];
  let selfClosing = false;
  for (;;) {
    while (j < n && WS.has(s[j])) j++;
    if (j >= n) return { kind: "incomplete" };
    if (s[j] === ">") { j++; break; }
    if (s[j] === "/") {
      j++;
      if (j >= n) return { kind: "incomplete" };
      if (s[j] === ">") { selfClosing = true; j++; break; }
      continue; // 슬래시는 속성 구분자로 취급한다(`<svg/onload=…>`)
    }
    const aStart = j;
    if (s[j] === "=") j++; // 이름 첫 글자의 '=' 는 이름의 일부(HTML5 사양)
    while (j < n && !WS.has(s[j]) && s[j] !== "/" && s[j] !== ">" && s[j] !== "=") j++;
    const aName = lower(s.slice(aStart, j));
    let k = j;
    while (k < n && WS.has(s[k])) k++;
    if (k >= n) return { kind: "incomplete" };
    if (s[k] === "=") {
      k++;
      while (k < n && WS.has(s[k])) k++;
      if (k >= n) return { kind: "incomplete" };
      const q = s[k];
      if (q === '"' || q === "'") {
        const close = s.indexOf(q, k + 1);
        if (close < 0) return { kind: "incomplete" };
        attrs.push({ name: aName, value: s.slice(k + 1, close) });
        j = close + 1; // 닫는 따옴표 바로 뒤에서 곧바로 다음 속성을 읽는다(공백 불필요: `"onerror=`)
      } else if (q === ">") {
        attrs.push({ name: aName, value: "" });
        j = k;
      } else {
        let e = k;
        while (e < n && !WS.has(s[e]) && s[e] !== ">") e++;
        attrs.push({ name: aName, value: s.slice(k, e) });
        j = e;
      }
    } else {
      attrs.push({ name: aName, value: null });
      j = k;
    }
  }
  return { kind: isEnd ? "end" : "start", name, attrs, selfClosing, end: j };
}

// ---- 문자 참조 해제 + URL 분류 ----
// 이름 있는 참조는 URL 판정에 영향을 줄 수 있는 것만 해제하고, 모르는 이름(세미콜론 포함)은 unknown 으로 표시해 URL 을 거부한다(fail-closed).
const NAMED = {
  colon: ":", Tab: "\t", NewLine: "\n", lpar: "(", rpar: ")", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", sol: "/", bsol: "\\", period: ".", comma: ",",
  semi: ";", equals: "=", num: "#", excl: "!", quest: "?", lsqb: "[", rsqb: "]", lbrace: "{", rbrace: "}", lowbar: "_", percnt: "%", plus: "+", ast: "*",
  commat: "@", dollar: "$", verbar: "|", grave: "`", Hat: "^", hyphen: "-", dash: "\u2010", nbsp: "\u00a0",
};
export function decodeCharRefs(s) {
  let unknown = false;
  const text = String(s).replace(/&(?:#[xX]([0-9a-fA-F]+)|#([0-9]+)|([A-Za-z][A-Za-z0-9]*));?/g, (m, hex, dec, name) => {
    if (hex !== undefined || dec !== undefined) {
      const cp = hex !== undefined ? parseInt(hex, 16) : parseInt(dec, 10);
      return !Number.isFinite(cp) || cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff) ? "\ufffd" : String.fromCodePoint(cp);
    }
    if (Object.hasOwn(NAMED, name)) return NAMED[name];
    if (m.endsWith(";")) unknown = true;
    return m;
  });
  return { text, unknown };
}

// URL 값을 브라우저가 해석하는 형태로 정규화해 분류한다: 문자 참조 해제 → 공백·제어·보이지 않는 문자 제거 → `\` 를 `/` 로.
// 반환 kind: fragment | relative | network-path(`//host`) | scheme(scheme 소문자) | empty | invalid(알 수 없는 문자 참조·스킴 모양의 상대 경로)
export function classifyUrl(raw) {
  const { text, unknown } = decodeCharRefs(raw);
  if (unknown) return { kind: "invalid", why: "알 수 없는 문자 참조" };
  const t = text.replace(/[\u0000-\u0020\u007f-\u009f\u00a0\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u2064\u3000\ufeff]/g, "").replace(/\\/g, "/");
  if (t === "") return { kind: "empty", url: t };
  if (t.startsWith("//")) return { kind: "network-path", url: t };
  const m = t.match(/^([A-Za-z][A-Za-z0-9+.\-]*):/);
  if (m) return { kind: "scheme", scheme: m[1].toLowerCase(), url: t };
  if (t[0] === "#") return { kind: "fragment", url: t };
  if (/^[^/?#]*:/.test(t)) return { kind: "invalid", why: "스킴 모양의 경로", url: t };
  return { kind: "relative", url: t };
}

// 링크(href·마크다운 링크·참조 정의)용: https·mailto·상대·#만 허용. 사유 문자열 또는 null.
export function linkUrlIssue(raw) {
  const c = classifyUrl(raw);
  if (c.kind === "empty" || c.kind === "fragment" || c.kind === "relative") return null;
  if (c.kind === "scheme") return c.scheme === "https" || c.scheme === "mailto" ? null : `허용되지 않은 URL 스킴 ${c.scheme}:`;
  if (c.kind === "network-path") return "프로토콜 상대 URL(//host) 금지";
  return `해석할 수 없는 URL(${c.why})`;
}
