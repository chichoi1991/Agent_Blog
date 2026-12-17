// tools/catblog-sync/test/backtest.mjs — 이미 게시된 글 쌍이 검증기를 통과하는지(오탐 0) 확인한다. 네트워크 필요(업스트림 원문 조회).
//   node tools/catblog-sync/test/backtest.mjs [--warn]     # --warn: 경고도 출력
// 업스트림(microsoft/mcscatblog)에는 토큰을 보내지 않는다 — 조직의 OAuth 앱 접근 제한 때문에 토큰을 실으면 공개 리소스도 403 이 된다.
// 레거시 파일명(catblog<숫자>-)은 order 규칙을 면제(legacy)하고, 신규 파일명(catblog-<slug>)은 YYYYMMDD 규칙까지 적용한다.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../lib/util.mjs";
import { validatePost } from "../validate.mjs";

if (process.env.NODE_TEST_CONTEXT) { console.log("skip: 네트워크 백테스트는 `node tools/catblog-sync/test/backtest.mjs` 로 직접 실행한다."); process.exit(0); } // `node --test <디렉터리>` 로 실행돼도 네트워크를 쓰지 않는다

const res = await fetch("https://api.github.com/repos/microsoft/mcscatblog/contents/_posts?ref=main", { headers: { "User-Agent": "catblog-sync" } });
if (!res.ok) { console.error(`업스트림 _posts 목록 조회 실패(${res.status})`); process.exit(2); }
const byslug = new Map((await res.json()).map((f) => [(f.name.match(/^\d{4}-\d{2}-\d{2}-(.+)\.md$/) || [])[1], f.download_url]));
const showWarn = process.argv.includes("--warn");
let pass = 0, fail = 0, warns = 0;
for (const f of readdirSync(join(ROOT, "_chapters")).filter((x) => /^catblog(\d+)?-/.test(x))) {
  const legacy = /^catblog\d+-/.test(f);
  const slug = f.replace(/^catblog\d*-/, "").replace(/\.md$/, "");
  const url = byslug.get(slug);
  const srcText = url ? await (await fetch(url)).text() : null;
  const r = validatePost({ slug, koText: readFileSync(join(ROOT, "_chapters", f), "utf8"), enText: readFileSync(join(ROOT, "_chapters_en", f), "utf8"), srcText, root: ROOT, legacy });
  r.ok ? pass++ : fail++;
  warns += r.warnings.length;
  console.log(`${r.ok ? "PASS" : "FAIL"} ${slug}${srcText ? "" : " (원문 없음 — 원문 대비 검증 생략)"}${r.errors.map((e) => `\n   ERROR ${e}`).join("")}${showWarn ? r.warnings.map((w) => `\n   WARN  ${w}`).join("") : ""}`);
}
console.log(`== pass ${pass} / fail ${fail} (경고 ${warns}건${showWarn ? "" : ", --warn 으로 표시"})`);
process.exit(fail ? 1 : 0);
