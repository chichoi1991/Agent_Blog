// tools/catblog-sync/test/publish.test.mjs — 가짜 GitHub API 로 publish.mjs 의 판정·쓰기 경로를 검증한다(라이브 쓰기 호출 없음).
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const helper = fileURLToPath(new URL("./mock-publish.mjs", import.meta.url));
function run(scenario, env = {}) {
  const e = { ...process.env, MOCK_SCENARIO: scenario, CATBLOG_PAT_IN_USE: "true", ...env };
  for (const k of ["CATBLOG_AUTOPUBLISH", "CATBLOG_SYNC"]) if (env[k] === undefined) delete e[k];
  const r = spawnSync(process.execPath, [helper], { encoding: "utf8", env: e, timeout: 30000 });
  const line = r.stdout.split("\n").find((l) => l.startsWith("CALLS_JSON:"));
  return { out: r.stdout, err: r.stderr, calls: line ? JSON.parse(line.slice("CALLS_JSON:".length)) : null };
}
const writes = (calls) => calls.filter((c) => c.m !== "GET" && c.path !== "/graphql");
const sig = (calls) => calls.map((c) => `${c.m} ${c.path}`);
const commentsTo = (calls, pr) => calls.filter((c) => c.m === "POST" && c.path === `/repos/o/r/issues/${pr}/comments`).map((c) => c.body).join("\n");

test("on: autofix 커밋 → ready → squash 병합(검증한 head sha 고정) → 브랜치 삭제 → 상태 이슈 알림", () => {
  const { calls, out, err } = run("merge", { CATBLOG_AUTOPUBLISH: "on" });
  assert.ok(calls, `${out}\n${err}`);
  const s = sig(calls), i = (x) => s.indexOf(x);
  assert.equal(s.filter((x) => x.startsWith("PUT /repos/o/r/contents/")).length, 2); // ko·en autofix 커밋
  assert.ok(i("POST /graphql") > i("PUT /repos/o/r/contents/_chapters/catblog-demo-post.md"));
  assert.ok(i("PUT /repos/o/r/pulls/12/merge") > i("POST /graphql"));
  const merge = calls.find((c) => c.path.endsWith("/pulls/12/merge"));
  assert.match(merge.body, /"sha":"newsha"/);
  assert.match(merge.body, /Fixes #7/);
  assert.ok(s.includes("DELETE /repos/o/r/git/refs/heads/copilot/demo"));
  assert.ok(s.includes("POST /repos/o/r/issues/99/comments"));
});

test("미설정(기본): 판정만 하고 쓰기 호출은 하나도 하지 않는다", () => {
  const { calls, out } = run("merge", {});
  assert.deepEqual(writes(calls), []);
  assert.match(out, /would-merge/);
});

test("--dry-run 은 on 이어도 쓰기 호출을 하지 않는다", () => {
  const { calls, out } = run("merge", { CATBLOG_AUTOPUBLISH: "on", MOCK_ARGS: "--dry-run" });
  assert.deepEqual(writes(calls), []);
  assert.match(out, /would-merge/);
});

test("off: 아무 API 도 호출하지 않는다", () => {
  const { calls } = run("merge", { CATBLOG_AUTOPUBLISH: "off" });
  assert.deepEqual(calls, []);
});

test("검증 실패 + PAT: 병합하지 않고 @copilot 수정 요청 댓글(마커 포함)", () => {
  const { calls } = run("reject", { CATBLOG_AUTOPUBLISH: "on" });
  assert.ok(!sig(calls).some((x) => x.endsWith("/merge")));
  const c = calls.find((x) => x.m === "POST" && x.path === "/repos/o/r/issues/12/comments");
  assert.match(c.body, /@copilot/);
  assert.match(c.body, /catblog-fix-round/);
});

test("--build-selftest: 글·API 없이 빌드 게이트 환경만 점검(통과/실패 보고)", () => {
  const ok = run("merge", { MOCK_ARGS: "--build-selftest", FAKE_JEKYLL: "ok" });
  assert.match(ok.out, /PASS jekyll build \+ check-images/);
  assert.deepEqual(ok.calls, []);
  const bad = run("merge", { MOCK_ARGS: "--build-selftest", FAKE_JEKYLL: "img-missing" });
  assert.match(bad.out, /FAIL check-images: 이미지 검사 실패: Missing local image/);
  assert.match(run("merge", { MOCK_ARGS: "--build-selftest", FAKE_JEKYLL: "env-fail" }).out, /FAIL jekyll build/);
});

test("hold 라벨이 붙은 PR 은 건드리지 않는다", () => {
  const { calls, out } = run("hold", { CATBLOG_AUTOPUBLISH: "on" });
  assert.deepEqual(writes(calls), []);
  assert.match(out, /skip\*\* hold 라벨/);
});

test("Copilot 이 6시간 넘게 끝내지 못한 PR: 수정 요청 없이 PR·이슈를 닫아 새 시도로 넘김", () => {
  const { calls } = run("stuck", { CATBLOG_AUTOPUBLISH: "on" });
  const s = sig(calls);
  assert.ok(s.includes("PATCH /repos/o/r/pulls/12") && s.includes("PATCH /repos/o/r/issues/7"));
  assert.equal(commentsTo(calls, 12).includes("@copilot"), false);
  assert.ok(!s.some((x) => x.endsWith("/merge")));
});

test("빌드 게이트 통과(Jekyll + check-images, 토큰은 Jekyll 에 전달되지 않음) 후 병합", () => {
  const { calls, err } = run("merge", { CATBLOG_AUTOPUBLISH: "on", FAKE_JEKYLL: "ok" });
  assert.ok(sig(calls).some((x) => x.endsWith("/pulls/12/merge")), err);
});

test("빌드 게이트: 렌더 결과에 없는 로컬 이미지는 Pages 배포와 같은 검사로 거부 → 수정 요청", () => {
  const { calls } = run("merge", { CATBLOG_AUTOPUBLISH: "on", FAKE_JEKYLL: "img-missing" });
  assert.ok(!sig(calls).some((x) => x.endsWith("/merge")));
  assert.match(commentsTo(calls, 12), /@copilot[\s\S]*이미지 검사 실패: Missing local image/);
});

test("빌드 게이트: 글 때문에 Jekyll 이 실패하면 수정 요청, 글과 무관한 환경 오류면 수정 요청 없이 알림만", () => {
  const content = run("merge", { CATBLOG_AUTOPUBLISH: "on", FAKE_JEKYLL: "content-fail" });
  assert.match(commentsTo(content.calls, 12), /jekyll build 실패/);
  const env = run("merge", { CATBLOG_AUTOPUBLISH: "on", FAKE_JEKYLL: "env-fail" });
  assert.equal(commentsTo(env.calls, 12), "");
  assert.ok(!sig(env.calls).some((x) => x.endsWith("/merge")));
  assert.match(commentsTo(env.calls, 99), /Jekyll 빌드 환경 오류/);
});

test("허용되지 않은 변경 파일(state.json) + PAT 없음: 이슈·PR 을 닫고 브랜치 삭제, 병합 안 함", () => {
  const { calls } = run("extra-file", { CATBLOG_AUTOPUBLISH: "on", CATBLOG_PAT_IN_USE: "false" });
  const s = sig(calls);
  assert.ok(!s.some((x) => x.endsWith("/merge")));
  assert.ok(s.includes("PATCH /repos/o/r/issues/7") && s.includes("PATCH /repos/o/r/pulls/12") && s.includes("DELETE /repos/o/r/git/refs/heads/copilot/demo"));
  assert.ok(calls.some((c) => c.body && c.body.includes("허용되지 않은 변경 파일")));
});
