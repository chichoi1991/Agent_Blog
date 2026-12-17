// catblog-sync/reconcile.mjs — 게시가 확인된 항목을 master 에서 단독으로 정리한다(state/manifest/incoming).
// PR(Copilot) 은 이 파일들을 건드리지 않는다. 쓰기 주체를 master 한 곳으로 모아 PR 간 충돌을 원천 제거한다.
//   node tools/catblog-sync/reconcile.mjs [--dry-run]
// 게시 판정: _chapters/catblog[NN]-<slug>.md 와 _chapters_en/ 짝이 모두 있으면 게시 완료.
import { readFileSync, writeFileSync, existsSync, rmSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, SYNC_DIR, readJson, isPublished, parseFrontMatter } from "./lib/util.mjs";

const DRY = process.argv.includes("--dry-run");
const MANIFEST = join(SYNC_DIR, "incoming", "_manifest.json");
const STATE = join(SYNC_DIR, "state.json");

export function reconcile({ dry = false } = {}) {
  const manifest = readJson(MANIFEST, { items: [] });
  const state = readJson(STATE, { processed: [] });
  if (!Array.isArray(state.processed)) throw new Error("state.processed 는 배열이어야 함");
  state.sha = state.sha || {};
  const done = new Set(state.processed);
  const finalized = [], remaining = [], healed = [];
  for (const it of manifest.items || []) {
    if (isPublished(it.slug)) {
      done.add(it.slug);
      if (it.source_sha) state.sha[it.slug] = it.source_sha;
      const inc = join(SYNC_DIR, "incoming", `${it.slug}.md`);
      if (existsSync(inc) && !dry) rmSync(inc);
      finalized.push(it.slug);
    } else remaining.push(it);
  }
  // 자가 치유: 사람이 직접 병합해 manifest 와 어긋난 게시본(짝이 모두 있는데 processed 에 없음)도 processed 에 올린다.
  const dir = join(ROOT, "_chapters");
  if (existsSync(dir)) {
    for (const f of readdirSync(dir).filter((x) => /^catblog/.test(x) && x.endsWith(".md"))) {
      const fm = parseFrontMatter(readFileSync(join(dir, f), "utf8"));
      const slug = (fm?.fm.source_url || "").match(/\/posts\/([^/]+)\/?$/)?.[1];
      if (slug && !done.has(slug) && isPublished(slug)) { done.add(slug); healed.push(slug); if (fm.fm.source_sha) state.sha[slug] = fm.fm.source_sha; }
    }
  }
  // 게시된 slug 의 잔여 staged 원문(레거시 번들 PR 이 incoming 을 지우지 않은 경우 등)도 정리한다.
  const incDir = join(SYNC_DIR, "incoming");
  const stale = existsSync(incDir) ? readdirSync(incDir).filter((f) => f.endsWith(".md") && isPublished(f.replace(/\.md$/, ""))) : [];
  if (!dry) for (const f of stale) rmSync(join(incDir, f));
  if (!finalized.length && !healed.length && !stale.length) { console.log("정리할 항목 없음."); return { finalized, healed }; }
  state.processed = [...state.processed, ...[...done].filter((s) => !state.processed.includes(s))];
  manifest.items = remaining;
  if (!dry) {
    writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n", "utf8");
    writeFileSync(STATE, JSON.stringify(state, null, 2) + "\n", "utf8");
  }
  console.log(`reconcile${dry ? "(dry-run)" : ""}: 확정 ${finalized.length}건 [${finalized.join(", ")}], 잔여 원문 삭제 ${stale.length}건, 자가치유 ${healed.length}건 [${healed.join(", ")}], 대기 ${remaining.length}건`);
  return { finalized, healed };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) reconcile({ dry: DRY });
