// tools/catblog-sync/test/publish.test.mjs — 가짜 GitHub API(mock-publish.mjs)로 publish.mjs 의 select/finish 판정·쓰기 경로를 검증한다(라이브 호출 없음).
// 각 시나리오는 자식 프로세스에서 main(argv, env) 를 실행하고 호출 목록(calls)·GITHUB_OUTPUT·작업 트리 상태를 돌려받는다.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { foldCopilotEvents, classifyImageErrors, interpretBuild } from "../publish.mjs";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const helper = fileURLToPath(new URL("./mock-publish.mjs", import.meta.url));
function run(cmd, { config = {}, env = {}, args = "" } = {}) {
  const e = { ...process.env, MOCK_CMD: cmd, MOCK_ARGS: args, MOCK_CONFIG: JSON.stringify(config), ...env };
  for (const k of ["CATBLOG_AUTOPUBLISH", "CATBLOG_SYNC", "GITHUB_OUTPUT", "CATBLOG_SKIP_BUILD", "SEL_LIVE"]) if (env[k] === undefined) delete e[k];
  const r = spawnSync(process.execPath, [helper], { encoding: "utf8", env: e, timeout: 60000 });
  const line = r.stdout.split("\n").find((l) => l.startsWith("RESULT_JSON:"));
  return { ...(line ? JSON.parse(line.slice("RESULT_JSON:".length)) : { calls: null }), out: r.stdout, err: r.stderr, status: r.status };
}
const isWrite = (c) => c.m !== "GET" && !(c.path === "/graphql" && !/mutation/.test(c.body || ""));
const writes = (calls) => calls.filter(isWrite);
const sig = (calls) => calls.map((c) => `${c.m} ${c.path}`);
const prComments = (calls, n = 12) => calls.filter((c) => c.m === "POST" && c.path === `/repos/o/r/issues/${n}/comments`).map((c) => c.body).join("\n");
const FIN = { BUILD_OUTCOME: "success", IMAGES_OUTCOME: "success", RENDER_OUTCOME: "success" };
const ON = { CATBLOG_AUTOPUBLISH: "on" };

// ================= select =================
test("select: 미설정(기본)은 판정만 — 쓰기 호출 0건, live=false", () => {
  const r = run("select");
  assert.ok(r.calls, r.out + r.err);
  assert.deepEqual(writes(r.calls), []);
  assert.equal(r.outputs.live, "false"); assert.equal(r.outputs.policy, "dry"); assert.equal(r.outputs.selected, "true");
  assert.match(r.out, /would-merge/);
});
test("select: off 는 API 를 하나도 호출하지 않는다", () => {
  const r = run("select", { env: { CATBLOG_AUTOPUBLISH: "off" } });
  assert.deepEqual(r.calls, []); assert.equal(r.outputs.selected, "false");
});
test("select: on 은 후보 1건을 고르고 두 파일을 작업 트리에 쓴다(쓰기 호출은 없음)", () => {
  const r = run("select", { env: ON });
  assert.deepEqual(writes(r.calls), []);
  assert.equal(r.outputs.live, "true"); assert.equal(r.outputs.pr, "12"); assert.equal(r.outputs.issue, "7"); assert.equal(r.outputs.slug, "demo-post"); assert.match(r.outputs.sha, /^a{40}$/);
  assert.deepEqual(r.tree, { ko: true, en: true });
  assert.ok(r.calls.some((c) => c.path.includes("/actions/workflows/")), "배포 게이트(Pages 실행 확인) 조회");
});
test("select: canary:<PR> — 지정 PR 만 live, 다른 번호면 판정만", () => {
  assert.equal(run("select", { env: { CATBLOG_AUTOPUBLISH: "canary:12" } }).outputs.live, "true");
  const r = run("select", { env: { CATBLOG_AUTOPUBLISH: "canary:13" } });
  assert.equal(r.outputs.live, "false"); assert.deepEqual(writes(r.calls), []);
});
test("select: --dry-run 은 on 이어도 쓰기 없음", () => {
  const r = run("select", { env: ON, args: "--dry-run" });
  assert.deepEqual(writes(r.calls), []); assert.equal(r.outputs.live, "false");
});
test("select: 실병합 정책인데 PAT 가 없으면 중단(GITHUB_TOKEN 폴백 없음)", () => {
  const r = run("select", { env: ON, config: { patInUse: false } });
  assert.match(r.error, /PAT/); assert.deepEqual(r.calls, []);
});
test("select: 변경 파일이 정확히 2개가 아니면 거부 + @copilot 수정 요청(병합 안 함)", () => {
  const r = run("select", { env: ON, config: { files: "extra", pr: { changed_files: 3 } } });
  assert.equal(r.outputs.selected, "false");
  assert.match(prComments(r.calls), /@copilot[\s\S]*catblog-fix-round[\s\S]*정확히 2개/);
  assert.equal(r.calls.some((c) => c.path.endsWith("/merge")), false);
});
test("select: PR 파일이 심볼릭 링크면 거부(일반 파일만)", () => {
  const r = run("select", { env: ON, config: { fileType: "symlink" } });
  assert.equal(r.outputs.selected, "false");
  assert.match(prComments(r.calls), /일반 파일이 아님/);
});
test("select: 규칙 위반 글(date 누락·<script>)은 수정 요청에 정확한 사유를 싣는다", () => {
  const r = run("select", { env: ON, config: { content: "bad" } });
  assert.equal(r.outputs.selected, "false");
  const c = prComments(r.calls);
  assert.match(c, /'date' 누락/); assert.match(c, /<script> 요소 금지/); assert.match(c, /catblog-fix-round/);
});
test("select: 수정 요청이 이미 2회면 이슈·PR 을 닫고 catblog-failed 를 붙이고 drain 을 켠다", () => {
  const cs = [{ body: "<!-- catblog-fix-round -->", ageH: 20 }, { body: "<!-- catblog-fix-round -->", ageH: 10 }];
  const r = run("select", { env: ON, config: { content: "bad", comments: cs, timeline: "normal" } });
  const s = sig(r.calls);
  assert.ok(s.includes("PATCH /repos/o/r/issues/7") && s.includes("PATCH /repos/o/r/pulls/12") && s.includes("POST /repos/o/r/issues/7/labels"));
  assert.ok(s.includes("DELETE /repos/o/r/git/refs/heads/copilot/demo"));
  assert.equal(r.outputs.drain, "true");
});
test("select: 24시간 세션 예산이 소진되면 수정 요청을 보류(hold)한다", () => {
  const r = run("select", { env: { ...ON, CATBLOG_MAX_PER_DAY: "2" }, config: { content: "bad", recentIssues: 2 } });
  assert.equal(prComments(r.calls).includes("@copilot"), false);
  assert.match(r.out, /hold/);
});
test("select: 마커 이슈가 닫혔거나(취소 의도) hold 라벨이면 건드리지 않는다", () => {
  for (const config of [{ issue: { state: "closed" } }, { pr: { labels: ["hold"] } }, { issue: { labels: ["catblog-sync", "hold"] } }]) {
    const r = run("select", { env: ON, config });
    assert.equal(r.outputs.selected, "false"); assert.deepEqual(writes(r.calls), [], JSON.stringify(config));
  }
});
test("select: 마커 이슈 작성자가 소유자가 아니면 신뢰하지 않는다(매핑 불명 → 알림만, 병합 안 함)", () => {
  const r = run("select", { env: ON, config: { issueAuthor: "mallory" } });
  assert.equal(r.outputs.selected, "false");
  assert.equal(r.calls.some((c) => c.path.endsWith("/merge")), false);
  assert.match(r.out, /연결되지 않음|처리할 PR 없음/);
});
test("select: copilot/ 브랜치가 아닌 PR·fork PR·base 가 다른 PR 은 건드리지 않는다", () => {
  for (const config of [{ pr: { headRef: "feature/x" } }, { pr: { baseRef: "dev" } }]) {
    const r = run("select", { env: ON, config });
    assert.equal(r.outputs.selected, "false"); assert.deepEqual(writes(r.calls), [], JSON.stringify(config));
  }
});
test("select: Copilot 세션 상태 — 작업 중·중첩 세션(미종료 1)·이벤트 없음은 skip", () => {
  for (const timeline of ["working", "nested", "none"]) {
    const r = run("select", { env: ON, config: { timeline } });
    assert.equal(r.outputs.selected, "false", timeline); assert.deepEqual(writes(r.calls), [], timeline);
  }
});
test("select: 마지막 시작 후 6시간 넘게 끝나지 않으면 수정 요청 없이 닫아 새 시도로 넘긴다(noFix)", () => {
  const r = run("select", { env: ON, config: { timeline: "stuck" } });
  assert.equal(prComments(r.calls).includes("@copilot"), false);
  assert.ok(sig(r.calls).includes("PATCH /repos/o/r/pulls/12"));
});
test("select: 수정 요청 후 Copilot 응답 대기 중이면 실패 분기보다 먼저 skip", () => {
  const r = run("select", { env: ON, config: { timeline: "failed", comments: [{ body: "<!-- catblog-fix-round -->", ageH: 0.5 }] } });
  assert.equal(r.outputs.selected, "false"); assert.deepEqual(writes(r.calls), []);
});
test("select: 세션 실패 이벤트는 noFix 로 닫는다", () => {
  const r = run("select", { env: ON, config: { timeline: "failed" } });
  assert.equal(prComments(r.calls).includes("@copilot"), false);
  assert.ok(sig(r.calls).includes("PATCH /repos/o/r/pulls/12"));
});
test("select: 원문(incoming)·manifest 항목이 없으면 hold(검사가 조용히 생략되지 않도록) — 시도 미소모", () => {
  for (const config of [{ source: false }, { manifest: false }]) {
    const r = run("select", { env: ON, config });
    assert.equal(r.outputs.selected, "false"); assert.match(r.out, /hold/);
    assert.equal(prComments(r.calls).includes("@copilot"), false); assert.equal(sig(r.calls).includes("PATCH /repos/o/r/pulls/12"), false);
  }
});
test("select: 내일(UTC) 날짜는 검증기는 통과하지만 Jekyll 이 출력하지 않으므로 hold, 그 이상 미래는 검증기가 거부", () => {
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const r = run("select", { env: ON, config: { date: tomorrow } });
  assert.equal(r.outputs.selected, "false"); assert.match(r.out, /아직 오지 않음/);
  const far = run("select", { env: ON, config: { date: "2999-01-01" } });
  assert.equal(far.outputs.selected, "false"); assert.match(prComments(far.calls), /date 가 미래임/);
});
test("select: 마지막 Pages 배포가 실패했거나 진행 중이면 병합 후보로 올리지 않는다(배포 게이트)", () => {
  for (const runs of ["failed", "active"]) {
    const r = run("select", { env: ON, config: { runs } });
    assert.equal(r.outputs.selected, "false", runs); assert.match(r.out, /배포 게이트/);
  }
});
test("select: CATBLOG_SKIP_BUILD 는 실병합 후보에서 무시, 판정만 하는 실행에서만 유효", () => {
  assert.equal(run("select", { env: { ...ON, CATBLOG_SKIP_BUILD: "1" } }).outputs.skip_build, "false");
  assert.equal(run("select", { env: { CATBLOG_SKIP_BUILD: "1" } }).outputs.skip_build, "true");
});
test("judge(플래그 없음 로컬 점검)와 알 수 없는 옵션", () => {
  assert.deepEqual(writes(run("judge").calls), []);
  assert.match(run("select", { args: "--no-build" }).error, /no-build|Unknown|unknown/i);
  assert.match(run("select", { args: "--pr 12;rm" }).error, /숫자/);
});

// ================= finish =================
test("finish: 빌드·이미지·렌더 통과 → 재확인 후 ready → head sha 고정 squash 병합 → 브랜치 삭제 → 상태 알림", () => {
  const r = run("finish", { env: { ...ON, ...FIN } });
  const s = sig(r.calls), i = (x) => s.indexOf(x);
  assert.ok(i("POST /graphql") >= 0 && i("PUT /repos/o/r/pulls/12/merge") > i("POST /graphql"));
  const merge = r.calls.find((c) => c.path.endsWith("/pulls/12/merge"));
  assert.match(merge.body, /"sha":"a{40}"/); assert.match(merge.body, /Fixes #7/); assert.match(merge.body, /"merge_method":"squash"/);
  assert.ok(s.includes("DELETE /repos/o/r/git/refs/heads/copilot/demo")); assert.ok(s.includes("POST /repos/o/r/issues/99/comments"));
  assert.equal(r.outputs.merged, "true"); assert.deepEqual(r.tree, { ko: false, en: false });
  assert.equal(s.some((x) => x.startsWith("PUT /repos/o/r/contents/")), false, "PR 브랜치에 쓰지 않는다");
});
test("finish: dry-run 정책이면 would-merge 로 끝나고 쓰기 없음", () => {
  const r = run("finish", { env: { ...FIN }, args: "--dry-run" });
  assert.deepEqual(writes(r.calls), []); assert.match(r.out, /would-merge/); assert.equal(r.outputs.merged, "false");
});
test("finish: 검증 이후 PR head 가 바뀌었으면 병합하지 않는다", () => {
  const r = run("finish", { env: { ...ON, ...FIN }, config: { pr: { headShaAtFinish: "b".repeat(40) } } });
  assert.equal(r.calls.some((c) => c.path.endsWith("/merge")), false); assert.match(r.out, /head 가 검증 이후 바뀜/);
});
test("finish: 마지막 Pages 배포 실패·진행 중이면 병합 보류", () => {
  assert.equal(run("finish", { env: { ...ON, ...FIN }, config: { runs: "failed" } }).calls.some((c) => c.path.endsWith("/merge")), false);
});
test("finish: Jekyll 빌드가 글 때문에 실패(기준선은 성공) → 수정 요청", () => {
  const r = run("finish", { env: { ...ON, ...FIN, BUILD_OUTCOME: "failure", BASELINE_OUTCOME: "success" } });
  assert.match(prComments(r.calls), /@copilot[\s\S]*Jekyll 빌드가 이 글을 추가했을 때만 실패/);
  assert.equal(r.calls.some((c) => c.path.endsWith("/merge")), false);
});
test("finish: 기준선 빌드도 실패 → PR 을 탓하지 않고 보류(PR·이슈에 쓰기 없음, 상태 이슈 알림만)", () => {
  const r = run("finish", { env: { ...ON, ...FIN, BUILD_OUTCOME: "failure", BASELINE_OUTCOME: "failure" } });
  assert.match(r.out, /hold-infra/);
  assert.deepEqual(writes(r.calls).filter((c) => !c.path.startsWith("/repos/o/r/issues/99")), []);
});
test("finish: 이미지 검사 — 이 글 귀속 오류는 수정 요청, 기준선 오류는 전체 보류, 네트워크 오류는 보류", () => {
  const rep = (problem, pages) => ({ errors: [{ url: "https://x.example/a.png", pages, problem }] });
  const mine = run("finish", { env: { ...ON, ...FIN, IMAGES_OUTCOME: "failure" }, config: { report: rep("Image not found", ["chapters/catblog-demo-post/index.html"]) } });
  assert.match(prComments(mine.calls), /@copilot[\s\S]*이미지 검사 실패/);
  const base = run("finish", { env: { ...ON, ...FIN, IMAGES_OUTCOME: "failure" }, config: { report: rep("Image not found", ["chapters/catblog9-other/index.html"]) } });
  assert.match(base.out, /hold-baseline/); assert.equal(prComments(base.calls).includes("@copilot"), false);
  const net = run("finish", { env: { ...ON, ...FIN, IMAGES_OUTCOME: "failure" }, config: { report: rep("Request failed with status 503", ["index.html"]) } });
  assert.match(net.out, /hold-infra/);
});
test("finish: 렌더 결과 불변식 — 위반은 수정 요청, 레이아웃 마커 문제는 보류, 미실행은 보류", () => {
  const viol = run("finish", { env: { ...ON, ...FIN, RENDER_OUTCOME: "failure" }, config: { renderReport: { ok: false, issues: [{ page: "chapters/catblog-demo-post/index.html", msg: "[본문] 위험한 요소 <script>" }] } } });
  assert.match(prComments(viol.calls), /@copilot[\s\S]*렌더 결과 위반[\s\S]*위험한 요소 <script>/);
  const layout = run("finish", { env: { ...ON, ...FIN, RENDER_OUTCOME: "failure" }, config: { renderReport: { ok: false, issues: [{ page: "x", msg: "본문 영역(chapter-body)을 찾지 못함", kind: "layout" }] } } });
  assert.match(layout.out, /hold-infra/); assert.equal(prComments(layout.calls).includes("@copilot"), false);
  const missing = run("finish", { env: { ...ON, ...FIN, RENDER_OUTCOME: "" } });
  assert.match(missing.out, /hold-infra/); assert.equal(missing.calls.some((c) => c.path.endsWith("/merge")), false);
});
test("finish: 병합이 405 로 한 번 거부되면 재시도해서 성공", () => {
  const r = run("finish", { env: { ...ON, ...FIN }, config: { mergeStatuses: [405, 200] } });
  assert.equal(r.calls.filter((c) => c.path.endsWith("/merge")).length, 2); assert.equal(r.outputs.merged, "true");
});
test("finish: 병합 실패 3회 연속이면 hold 라벨 + 알림, 그 전에는 댓글만", () => {
  const once = run("finish", { env: { ...ON, ...FIN }, config: { mergeStatuses: [409] } });
  assert.match(prComments(once.calls), /catblog-merge-failure[\s\S]*1\/3/); assert.equal(sig(once.calls).includes("POST /repos/o/r/issues/12/labels"), false);
  const third = run("finish", { env: { ...ON, ...FIN }, config: { mergeStatuses: [409], comments: [{ body: "<!-- catblog-merge-failure -->", ageH: 3 }, { body: "<!-- catblog-merge-failure -->", ageH: 2 }] } });
  assert.ok(sig(third.calls).includes("POST /repos/o/r/issues/12/labels"));
});
test("finish: selftest(빌드 리허설) — 통과/실패 보고, PR·API 호출 없음", () => {
  const ok = run("finish", { env: { ...FIN, SELFTEST: "true" } });
  assert.match(ok.out, /PASS/); assert.deepEqual(writes(ok.calls ?? []), []); assert.equal(ok.status, 0);
  const bad = run("finish", { env: { ...FIN, SELFTEST: "true", IMAGES_OUTCOME: "cancelled" } });
  assert.match(bad.out, /FAIL/); assert.equal(bad.status, 1);
});
test("finish: select 출력이 올바르지 않으면 중단(slug·sha 형식)", () => {
  assert.match(run("finish", { env: { ...ON, ...FIN, SEL_SLUG: "../x" } }).error ?? "", /올바르지 않음/);
});
test("cleanup: 작업 트리에 쓴 두 파일을 지운다", () => {
  const r = run("cleanup", { env: ON });
  assert.deepEqual(r.tree, { ko: false, en: false });
});

// ================= 순수 함수 =================
const ev = (event, h) => ({ event, created_at: new Date(Date.now() - h * 3600e3).toISOString() });
test("foldCopilotEvents: 시작−종료로 미종료 세션 수를 센다(중첩 가능), 알 수 없는 이벤트는 무시", () => {
  assert.equal(foldCopilotEvents([ev("copilot_work_started", 3), ev("copilot_work_started", 2), ev("copilot_work_finished", 1)]).open, 1);
  assert.equal(foldCopilotEvents([ev("copilot_work_started", 3), ev("copilot_work_finished", 2)]).open, 0);
  assert.equal(foldCopilotEvents([]).none, true);
  assert.equal(foldCopilotEvents([ev("copilot_work_started", 3), ev("copilot_work_unknown", 2)]).open, 1);
  const f = foldCopilotEvents([ev("copilot_work_started", 3), ev("copilot_work_finished_failure", 2)]);
  assert.equal(f.failed, true); assert.equal(f.open, 0);
});
test("classifyImageErrors: 이 글 귀속/기준선/일시 오류 분류", () => {
  const c = classifyImageErrors([
    { url: "https://x/a.png", pages: ["chapters/catblog-demo-post/index.html"], problem: "404" },
    { url: "https://x/b.png", pages: ["chapters/catblog9-old/index.html"], problem: "404" },
    { url: "https://x/c.png", pages: ["index.html"], problem: "Request failed with status 503" },
  ], "demo-post");
  assert.deepEqual([c.pr.length, c.baseline.length, c.transient.length], [1, 1, 1]);
});
test("interpretBuild: 통과 조건과 보류·실패 분기", () => {
  const d = mkdtempSync(join(tmpdir(), "catblog-ib-"));
  try {
    for (const p of ["chapters/catblog-s", "en/chapters/catblog-s"]) { mkdirSync(join(d, p), { recursive: true }); writeFileSync(join(d, p, "index.html"), "x"); }
    const base = { slug: "s", build: "success", images: "success", render: "success", siteDir: d };
    assert.equal(interpretBuild(base).kind, "pass");
    assert.equal(interpretBuild({ ...base, render: undefined }).kind, "infra");
    assert.equal(interpretBuild({ ...base, build: "failure", baseline: "success" }).kind, "pr-fail");
    assert.equal(interpretBuild({ ...base, build: "failure", baseline: "failure" }).kind, "infra");
    assert.equal(interpretBuild({ ...base, build: "cancelled" }).kind, "infra");
    assert.equal(interpretBuild({ ...base, images: undefined }).kind, "infra");
    assert.equal(interpretBuild({ ...base, slug: "t" }).kind, "pr-fail"); // 렌더 결과에 페이지가 없음
    assert.equal(interpretBuild({ ...base, build: "skipped" }).kind, "skipped");
  } finally { rmSync(d, { recursive: true, force: true }); }
});
