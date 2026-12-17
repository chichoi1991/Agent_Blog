// tools/catblog-sync/test/fake-jekyll.mjs — publish 빌드 게이트 테스트용 가짜 Jekyll(직접 실행 대상 아님).
// CATBLOG_JEKYLL_CMD='["<node>","<이 파일>"]' 로 연결되며 인자는 `build --quiet -d <site>`. 동작은 FAKE_JEKYLL 로 고른다:
//   ok | img-missing(렌더된 HTML 이 없는 로컬 이미지를 가리킴) | content-fail(글 파일이 있을 때만 실패) | env-fail(항상 실패)
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

if (!process.argv.includes("-d")) process.exit(0); // `node --test <디렉터리>` 가 이 파일을 테스트로 오인해 실행해도 아무 일도 하지 않는다
const mode = process.env.FAKE_JEKYLL || "ok";
const site = process.argv[process.argv.indexOf("-d") + 1];
if (Object.keys(process.env).some((k) => /TOKEN|SECRET|PASSWORD|CREDENTIAL/i.test(k))) { console.error("LEAK: 토큰류 환경 변수가 Jekyll 에 전달됨"); process.exit(3); }
if (mode === "env-fail") { console.error("Could not find gem 'github-pages'"); process.exit(1); }
if (mode === "content-fail" && existsSync(join(process.cwd(), "_chapters", "catblog-demo-post.md"))) { console.error("Liquid Exception: demo-post"); process.exit(1); }
const page = `<html><body><img src="/Agent_Blog/assets/catblog/demo-post/a.png"></body></html>`;
for (const p of ["chapters/catblog-demo-post", "en/chapters/catblog-demo-post"]) { mkdirSync(join(site, p), { recursive: true }); writeFileSync(join(site, p, "index.html"), page); }
if (mode !== "img-missing") { mkdirSync(join(site, "assets/catblog/demo-post"), { recursive: true }); writeFileSync(join(site, "assets/catblog/demo-post/a.png"), "png"); }
