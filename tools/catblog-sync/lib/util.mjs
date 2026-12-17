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

// 이 리포의 평평한 `key: value` 프론트매터만 다룬다. 반환: { fm, body } | null
export function parseFrontMatter(text) {
  const m = String(text).replace(/^\uFEFF/, "").match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return null;
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (v.length > 1 && ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))) v = v.slice(1, -1);
    fm[kv[1]] = v;
  }
  return { fm, body: m[2] };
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
