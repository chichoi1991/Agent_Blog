// tools/catblog-sync/test/backtest.mjs — 기존 게시본 쌍이 검증기를 통과하는지(오탐 0) 확인한다. 네트워크 필요(원문 raw 조회).
//   node tools/catblog-sync/test/backtest.mjs
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/util.mjs";
import { validatePost } from "../validate.mjs";

const list = await (await fetch("https://api.github.com/repos/microsoft/mcscatblog/contents/_posts?ref=main")).json();
const byslug = new Map(list.map((f) => [(f.name.match(/^\d{4}-\d{2}-\d{2}-(.+)\.md$/) || [])[1], f.download_url]));
let pass = 0, fail = 0;
for (const f of readdirSync(join(ROOT, "_chapters")).filter((x) => /^catblog\d*-/.test(x))) {
  const slug = f.replace(/^catblog\d*-/, "").replace(/\.md$/, "");
  const url = byslug.get(slug);
  const srcText = url ? await (await fetch(url)).text() : null;
  const r = validatePost({ slug, koText: readFileSync(join(ROOT, "_chapters", f), "utf8"), enText: readFileSync(join(ROOT, "_chapters_en", f), "utf8"), srcText, root: ROOT, legacy: true });
  r.ok ? pass++ : fail++;
  console.log(`${r.ok ? "PASS" : "FAIL"} ${slug}${r.errors.map((e) => `\n   ERROR ${e}`).join("")}`);
}
console.log(`== pass ${pass} / fail ${fail}`);
process.exit(fail ? 1 : 0);
