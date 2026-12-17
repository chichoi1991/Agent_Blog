// catblog-sync/lib/assets.mjs — 스테이징 이미지 에셋 판정 (의존성 없음)
// 에셋은 PR 게이트 없이 master 로 커밋돼 같은 origin 으로 배포되므로, 확장자뿐 아니라 파일 앞부분의 매직 바이트로 실제 형식을 확인한다.
// SVG 는 스크립트·이벤트 핸들러·외부 로드가 가능한 문서라 받지 않는다(정화 대신 거부).

export const ASSET_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
export const ASSET_EXT = { ".png": "png", ".jpg": "jpeg", ".jpeg": "jpeg", ".gif": "gif", ".webp": "webp", ".avif": "avif" };
export const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;

const latin = (b, s, e) => b.subarray(s, e).toString("latin1");
// 실제 형식 이름(png·jpeg·gif·webp·avif) 또는 null
export function sniffImage(buf) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) return "png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length >= 6 && /^GIF8[79]a$/.test(latin(b, 0, 6))) return "gif";
  if (b.length >= 12 && latin(b, 0, 4) === "RIFF" && latin(b, 8, 12) === "WEBP") return "webp";
  if (b.length >= 12 && latin(b, 4, 8) === "ftyp" && /^avi[fs]$/.test(latin(b, 8, 12))) return "avif";
  return null;
}

// 에셋 한 개(파일명·바이트)를 판정한다. 문제 문자열 또는 null.
export function assetIssue(name, buf) {
  if (!ASSET_NAME.test(name) || name.includes("..")) return `파일명이 허용 형식(영문·숫자·._- , 첫 글자 영숫자)이 아님: ${name.slice(0, 60)}`;
  const ext = (name.match(/\.[A-Za-z0-9]+$/) || [""])[0].toLowerCase();
  if (ext === ".svg") return "SVG 에셋 금지(스크립트·이벤트 핸들러·외부 로드가 가능한 문서라 배포 전 검증 없이 올릴 수 없음)";
  const kind = ASSET_EXT[ext];
  if (!kind) return `허용되지 않은 확장자: ${ext || "(없음)"}`;
  const real = sniffImage(buf);
  if (real !== kind) return `확장자(${ext})와 실제 형식(${real ?? "알 수 없음"})이 다름`;
  return null;
}
