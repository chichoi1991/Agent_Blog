// catblog-sync/lib/util.mjs — 공용 유틸 (의존성 없음, Node 18+)
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// CATBLOG_ROOT 는 테스트용 재정의(기본: 리포 루트).
export const ROOT = process.env.CATBLOG_ROOT || join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
export const SYNC_DIR = join(ROOT, "tools", "catblog-sync");
export const SITE_POSTS = "https://microsoft.github.io/mcscatblog/posts/";

// git blob sha: 업스트림 contents API 의 sha 와 동일(원문 바이트로 계산).
export function gitBlobSha(buf) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf, "utf8");
  return createHash("sha1").update(`blob ${b.length}\0`).update(b).digest("hex");
}

export function readJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  try { return JSON.parse(readFileSync(path, "utf8")); } catch { return fallback; }
}

// kill switch 변수(CATBLOG_SYNC · CATBLOG_AUTOPUBLISH) 해석. 기본(미설정)은 안전한 읽기 전용이다.
//   on  → "live"  쓰기(스테이징·이슈·병합·정리) 허용
//   off → "off"   완전 중지(아무 호출도 하지 않음)
//   그 외(미설정 포함) → "dry"  판정·계획만 출력(GET 만 사용)
// dry=true(--dry-run·수동 dry_run 입력)이면 on 이어도 "dry" 로 낮춘다.
// 정확히 "on"/"off" 만 인식한다(대소문자·공백 구분) — 워크플로의 셸 비교(`[ "$V" = "on" ]`)와 같은 규칙이라 둘이 어긋나지 않는다.
export function pipelineMode(value, { dry = false } = {}) {
  const v = String(value ?? "");
  if (v === "off") return "off";
  return v === "on" && !dry ? "live" : "dry";
}

// 이 리포의 평평한 `key: value` 프론트매터를 다룬다. 반환: { fm, raw, keys, nested, unparsed, body } | null
//   fm      = 따옴표를 벗긴 값, raw = 원본 값(YAML 인용 점검용)
//   nested  = 값이 비어 있고 아래에 들여쓴 줄/목록이 이어지는 키(예: `image:` 아래 `path:`/`alt:` 매핑)
//   unparsed = 해석할 수 없는 최상위 줄(Jekyll 의 YAML 파서가 거부할 줄)
export function parseFrontMatter(text) {
  const m = String(text).replace(/^\uFEFF/, "").match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return null;
  const fm = {}, raw = {}, keys = [], nested = [], unparsed = [];
  let last = null;
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim() || /^\s*#/.test(line)) continue;
    const kv = line.match(/^([A-Za-z_][A-Za-z0-9_]*):(?:[ \t]+(.*))?$/);
    if (kv) {
      const r = (kv[2] ?? "").trim();
      let v = r;
      if (v.length > 1 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))) v = v.slice(1, -1);
      fm[kv[1]] = v; raw[kv[1]] = r; keys.push(kv[1]); last = kv[1];
      continue;
    }
    if (last !== null && (/^[ \t]+\S/.test(line) || /^-[ \t]/.test(line))) { if (raw[last] === "" && !nested.includes(last)) nested.push(last); continue; }
    unparsed.push(line);
  }
  return { fm, raw, keys, nested, unparsed, body: m[2] };
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// 신규 규칙 catblog-<slug>.md, 레거시 catblog<숫자>-<slug>.md 를 모두 찾는다.
export function findChapter(dir, slug) {
  if (!existsSync(dir)) return null;
  const re = new RegExp(`^catblog(?:\\d+)?-${esc(slug)}\\.md$`);
  const hit = readdirSync(dir).find((f) => re.test(f));
  return hit ? join(dir, hit) : null;
}

export function isPublished(slug, root = ROOT) {
  return !!(findChapter(join(root, "_chapters"), slug) && findChapter(join(root, "_chapters_en"), slug));
}

// "2026-10-21 09:00:00 +0200" → "2026-10-21"
export const ymd = (s) => (String(s || "").match(/^\d{4}-\d{2}-\d{2}/) || [""])[0];
