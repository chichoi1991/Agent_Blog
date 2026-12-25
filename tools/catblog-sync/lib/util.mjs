// catblog-sync/lib/util.mjs — 공용 유틸 (의존성 없음, Node 18+)
import { readFileSync, existsSync, readdirSync, realpathSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_BASEURL } from "./policy.mjs";

// CATBLOG_ROOT 는 테스트용 재정의(기본: 리포 루트).
export const ROOT = process.env.CATBLOG_ROOT || join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
export const SYNC_DIR = join(ROOT, "tools", "catblog-sync");
export const SITE_POSTS = "https://microsoft.github.io/mcscatblog/posts/";

// _config.yml 의 baseurl(Liquid relative_url 이 붙이는 접두사).
export function siteBaseurl(root = ROOT) {
  try { const m = readFileSync(join(root, "_config.yml"), "utf8").match(/^baseurl:[ \t]*["']?([^"'\s#]*)["']?[ \t]*(?:#.*)?$/m); if (m) return m[1].replace(/\/+$/, ""); } catch { /* 없으면 기본값 */ }
  return DEFAULT_BASEURL;
}

// CLI 직접 실행 여부. 경로 표기가 달라도(예: Windows `\\?\` 접두사, 상대 경로) 같은 파일이면 true — 단순 문자열 비교는
// 표기가 다르면 CLI 가 조용히 아무것도 하지 않고 exit 0 으로 끝나는(가짜 통과) 문제가 있다.
export function isMain(metaUrl) {
  if (!process.argv[1]) return false;
  const norm = (p) => { try { return realpathSync.native(p); } catch { return resolve(p); } };
  return norm(fileURLToPath(metaUrl)) === norm(process.argv[1]);
}

// git blob sha: 업스트림 contents API 의 sha 와 동일(원문 바이트로 계산).
export function gitBlobSha(buf) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf, "utf8");
  return createHash("sha1").update(`blob ${b.length}\0`).update(b).digest("hex");
}

// 파일이 없을 때(ENOENT)만 fallback 을 돌려준다. 읽기·파싱 오류는 던진다 — 손상된 state.json·_manifest.json 을 빈 값으로 보고 덮어쓰면 묘비·sha 를 잃는다.
export function readJson(path, fallback) {
  let text;
  try { text = readFileSync(path, "utf8"); } catch (e) { if (e?.code === "ENOENT") return fallback; throw e; }
  try { return JSON.parse(text); } catch (e) { throw new Error(`${path} 을(를) JSON 으로 읽지 못함(손상?): ${e.message} — 빈 값으로 대체하지 않고 중단함`); }
}

// kill switch 변수 CATBLOG_SYNC 해석. 기본(미설정)은 안전한 읽기 전용이다.
//   on  → "live"  쓰기(스테이징·이슈) 허용
//   off → "off"   완전 중지(아무 호출도 하지 않음). 단 수동 dry-run(dry=true)은 읽기 전용이라 켜기 전 점검용으로 허용한다.
//   그 외(미설정 포함) → "dry"  계획만 출력(GET 만 사용)
// dry=true(--dry-run·수동 dry_run 입력)이면 on 이어도 "dry" 로 낮춘다.
// 정확히 "on"/"off" 만 인식한다(대소문자·공백 구분) — 워크플로의 셸 비교(`[ "$V" = "on" ]`)와 같은 규칙이라 둘이 어긋나지 않는다.
export function pipelineMode(value, { dry = false } = {}) {
  const v = String(value ?? "");
  if (v === "off") return dry ? "dry" : "off";
  return v === "on" && !dry ? "live" : "dry";
}

// kill switch 변수 CATBLOG_AUTOPUBLISH 해석(실병합 허용 범위).
//   off            → { kind: "off" }     완전 중지(수동 dry-run 은 읽기 전용이라 허용 → "dry")
//   canary:<PR번호> → { kind: "canary" }  그 PR 만 실병합, 나머지는 판정만
//   on             → { kind: "on" }      적격 PR 전부 실병합
//   그 외(미설정 포함) → { kind: "dry" }  판정만(쓰기 호출은 코드로 차단)
// ※ 검토 문서는 '미설정=전체' 로 적었지만, 이 구현은 "변수가 없는 기본 상태에서 안전하게 동작(병합은 on 일 때만)" 을 우선해 미설정=판정만이다.
export function autopublishPolicy(value, { dry = false } = {}) {
  const v = String(value ?? "");
  if (v === "off") return dry ? { kind: "dry" } : { kind: "off" };
  if (dry) return { kind: "dry" };
  if (v === "on") return { kind: "on" };
  const m = v.match(/^canary:([1-9][0-9]*)$/);
  return m ? { kind: "canary", canary: Number(m[1]) } : { kind: "dry" };
}
// 이 정책에서 해당 PR 을 실제로 병합·수정(댓글·닫기)해도 되는가
export const mayMerge = (policy, pr) => policy.kind === "on" || (policy.kind === "canary" && policy.canary === Number(pr));

// 업스트림·PR 유래 문자열을 이슈 제목·본문처럼 엄격해야 하는 곳에 넣기 전의 정제(개행·백틱·꺾쇠·@·#·괄호 제거).
export const safe = (s, n = 160) => String(s ?? "").replace(/[\r\n`<>@|\[\]()#]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
// HTML 주석 여닫기(`<!--`·`-->`)를 엔티티로 바꿔 봇 댓글 안에서 마커(`<!-- catblog-... -->`)를 흉내 내거나 내용을 숨기지 못하게 한다.
export const defangMarkup = (s) => String(s ?? "").replace(/<!--/g, "&lt;!--").replace(/-->/g, "--&gt;");
// 댓글·알림·로그에 실리는 PR 유래 문자열(검증 사유의 인용 조각 등)의 정제: 제어·양방향 문자 제거, HTML 주석(마커 위조) 무력화, `::`(워크플로 명령 형태) 무력화,
// @멘션·#이슈 링크·마크다운 링크 무력화. 사람이 읽을 수 있게 내용은 최대한 보존한다.
export const safeText = (s, n = 300) => defangMarkup(String(s ?? "")
  .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2028\u2029\ufeff]/g, " "))
  .replace(/::/g, ": :")
  .replace(/@/g, "@\u200b")
  .replace(/#(?=\d)/g, "#\u200b")
  .replace(/\]\(/g, "] (")
  .replace(/\s+/g, " ").trim().slice(0, n);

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
