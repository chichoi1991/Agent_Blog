// tools/catblog-sync/test/fetch.test.mjs — 감지 스크립트의 업스트림 값 검증(feed·sitemap 의 발행일 형식). 네트워크 없이 가짜 업스트림으로 `--check`(쓰기 없음)만 실행한다.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const fetchJs = fileURLToPath(new URL("../fetch.mjs", import.meta.url));
const preload = pathToFileURL(fileURLToPath(new URL("./mock-upstream.mjs", import.meta.url))).href;

function check(entries, extraEnv = {}) {
  const root = mkdtempSync(join(tmpdir(), "catblog-fetch-"));
  try {
    const r = spawnSync(process.execPath, ["--import", preload, fetchJs, "--check"], { encoding: "utf8", env: { ...process.env, CATBLOG_ROOT: root, CATBLOG_CUTOFF: "2026-07-01", MOCK_UPSTREAM: JSON.stringify(entries), ...extraEnv }, timeout: 60000 });
    return { out: r.stdout, err: r.stderr, status: r.status };
  } finally { rmSync(root, { recursive: true, force: true }); }
}

test("fetch --check: 발행일이 YYYY-MM-DD 가 아닌 업스트림 항목(경로 조작 시도 포함)은 건너뛰고 경고 — 정상 항목만 후보", () => {
  const r = check([
    { slug: "good-post", lastmod: "2099-01-02", published: "2099-01-01T09:00:00Z" },
    { slug: "evil-date", lastmod: "2099-01-02", published: "../../etc/passwd" },
    { slug: "short-date", lastmod: "2099-01-02", published: "2099-1-1" },
  ]);
  assert.equal(r.status, 0, r.err);
  assert.match(r.out, /신규 글 1건 발견[\s\S]*good-post/);
  assert.doesNotMatch(r.out, /evil-date|short-date/);
  assert.match(r.err, /evil-date: 발행일 형식이 YYYY-MM-DD 가 아니어서 건너뜀/); assert.match(r.err, /short-date: 발행일 형식/);
  assert.match(r.out, /\(--check\) 드라이런/);
});
test("fetch --check: 컷오프 이전 글은 후보가 아니다(회귀 확인)", () => {
  const r = check([{ slug: "old-post", lastmod: "2026-01-01", published: "2026-01-01T00:00:00Z" }]);
  assert.match(r.out, /신규 글 없음/);
});
