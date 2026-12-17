// tools/catblog-sync/test/reconcile.test.mjs — 게시 확인 후 state/manifest/incoming 정리(master 단독 쓰기)
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = mkdtempSync(join(tmpdir(), "catblog-reconcile-"));
process.env.CATBLOG_ROOT = root;
const sync = join(root, "tools", "catblog-sync"), SHA = "b".repeat(40);
mkdirSync(join(sync, "incoming"), { recursive: true });
writeFileSync(join(sync, "state.json"), JSON.stringify({ processed: ["old-post"] }, null, 2));
writeFileSync(join(sync, "incoming", "_manifest.json"), JSON.stringify({ items: [{ slug: "new-post", source_sha: SHA }, { slug: "waiting-post" }] }, null, 2));
for (const s of ["new-post", "waiting-post", "stale-post"]) writeFileSync(join(sync, "incoming", `${s}.md`), "src");
const chapter = (dir, slug, lang) => { mkdirSync(join(root, dir), { recursive: true }); writeFileSync(join(root, dir, `catblog-${slug}.md`), `---\nlang: ${lang}\nsource_url: "https://microsoft.github.io/mcscatblog/posts/${slug}/"\n---\nx`); };
for (const s of ["new-post", "stale-post"]) { chapter("_chapters", s, "ko"); chapter("_chapters_en", s, "en"); }
const { reconcile } = await import("../reconcile.mjs");
const utilModule = await import("../lib/util.mjs");
const read = (p) => JSON.parse(readFileSync(join(sync, p), "utf8"));

test("dry-run 은 아무것도 바꾸지 않는다", () => {
  const before = readFileSync(join(sync, "state.json"), "utf8");
  const r = reconcile({ dry: true });
  assert.deepEqual(r.finalized, ["new-post"]);
  assert.equal(readFileSync(join(sync, "state.json"), "utf8"), before);
  assert.ok(existsSync(join(sync, "incoming", "new-post.md")) && existsSync(join(sync, "incoming", "stale-post.md")));
});

test("게시된 항목만 확정: processed·sha 추가, manifest·incoming 정리, 대기 항목은 보존", () => {
  reconcile();
  const st = read("state.json");
  assert.ok(st.processed.includes("new-post") && st.processed.includes("old-post") && st.sha["new-post"] === SHA);
  assert.deepEqual(read("incoming/_manifest.json").items.map((i) => i.slug), ["waiting-post"]);
  assert.ok(!existsSync(join(sync, "incoming", "new-post.md")) && !existsSync(join(sync, "incoming", "stale-post.md")));
  assert.ok(existsSync(join(sync, "incoming", "waiting-post.md")));
  assert.deepEqual(reconcile().finalized, []); // 멱등
});

test("손상된 state.json·_manifest.json 은 빈 값으로 덮어쓰지 않고 중단 — 파일은 그대로(묘비·sha 보존), 없을 때만 기본값", () => {
  const { readJson } = utilModule;
  assert.deepEqual(readJson(join(sync, "nope.json"), { a: 1 }), { a: 1 });
  const stateFile = join(sync, "state.json"), manFile = join(sync, "incoming", "_manifest.json");
  const [s0, m0] = [readFileSync(stateFile, "utf8"), readFileSync(manFile, "utf8")];
  try {
    writeFileSync(stateFile, "{ processed: [broken");
    assert.throws(() => reconcile(), /JSON 으로 읽지 못함/);
    assert.equal(readFileSync(stateFile, "utf8"), "{ processed: [broken", "손상 파일을 덮어쓰지 않는다");
    writeFileSync(stateFile, s0); writeFileSync(manFile, "");
    assert.throws(() => reconcile({ dry: true }), /JSON 으로 읽지 못함/);
    writeFileSync(manFile, m0);
    assert.doesNotThrow(() => reconcile({ dry: true }));
  } finally { writeFileSync(stateFile, s0); writeFileSync(manFile, m0); }
});
