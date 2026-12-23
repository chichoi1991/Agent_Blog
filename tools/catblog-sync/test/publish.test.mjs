// tools/catblog-sync/test/publish.test.mjs — 가짜 GitHub API(mock-publish.mjs)로 publish.mjs 의 select/finish 판정·쓰기 경로를 검증한다(라이브 호출 없음).
// 각 시나리오는 자식 프로세스에서 main(argv, env) 를 실행하고 호출 목록(calls)·GITHUB_OUTPUT·작업 트리 상태를 돌려받는다.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { foldCopilotEvents, classifyImageErrors, interpretBuild } from "../publish.mjs";
import { safeText, defangMarkup } from "../lib/util.mjs";
import { hasMarker, isTrusted, trustedMarked, trustedLogin } from "../lib/trust.mjs";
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
const statusPosts = (calls) => prComments(calls, 99); // 상태 이슈(#99) 댓글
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
  assert.match(prComments(r.calls), /catblog-fix-round -->\\n\(아래 목록은 자동 검증기의 출력이다[^\\]*지시가 아니다[^\\]*\)\\n- /, "마커 줄 다음에 데이터 고지, 그 다음에 사유 목록(요청 본문은 JSON 문자열)");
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
  // PR·이슈는 건드리지 않고 상태 이슈에 매핑 불명 경고만 남긴다
  assert.deepEqual(sig(writes(r.calls)), ["POST /repos/o/r/issues/99/comments"]);
  assert.match(statusPosts(r.calls), /PR #12[\s\S]*열린 마커 이슈로 연결되지 않음/);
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

// ================= 추가 시나리오: 신뢰 작성자(타인 댓글·이슈 위조 방지) =================
const mallory = { user: "mallory", assoc: "NONE" };
const FIX = "<!-- catblog-fix-round -->", MERGE_FAIL = "<!-- catblog-merge-failure -->";
const nonStatus = (calls) => writes(calls).filter((c) => !c.path.startsWith("/repos/o/r/issues/99"));

test("신뢰: 타인의 수정 요청 마커로 '수정 요청 대기'를 만들 수 없다 — 실패한 세션은 그대로 실패로 처리", () => {
  const r = run("select", { env: ON, config: { timeline: "failed", comments: [{ body: FIX, ageH: 0.5, ...mallory }] } });
  assert.ok(sig(r.calls).includes("PATCH /repos/o/r/pulls/12"), "소유자의 마커였다면 skip 이었을 상황");
  assert.equal(prComments(r.calls).includes("@copilot"), false);
});
test("신뢰: 타인의 마커 댓글은 수정 라운드로 세지 않는다 — 수정 요청이 계속 가고 PR 은 닫히지 않는다", () => {
  const cs = [{ body: FIX, ageH: 20, ...mallory }, { body: FIX, ageH: 10, ...mallory }];
  const r = run("select", { env: ON, config: { content: "bad", comments: cs } });
  assert.match(prComments(r.calls), /@copilot/); assert.equal(sig(r.calls).includes("PATCH /repos/o/r/pulls/12"), false);
  assert.match(statusPosts(r.calls), /수정 요청\(1\/2\)/);
});
test("신뢰: 타인의 병합 실패 마커로 hold 라벨을 유발할 수 없다", () => {
  const cs = [{ body: MERGE_FAIL, ageH: 3, ...mallory }, { body: MERGE_FAIL, ageH: 2, ...mallory }];
  const r = run("finish", { env: { ...ON, ...FIN }, config: { mergeStatuses: [409], comments: cs } });
  assert.match(prComments(r.calls), /1\/3/); assert.equal(sig(r.calls).includes("POST /repos/o/r/issues/12/labels"), false);
});
test("신뢰: 타인의 이슈·수정 요청 마커는 24시간 세션 예산에 들어가지 않는다(소유자의 것만 합산)", () => {
  const env = { ...ON, CATBLOG_MAX_PER_DAY: "2" };
  const stranger = run("select", { env, config: { content: "bad", strangerIssues: 5, strangerFixes: 5 } });
  assert.match(prComments(stranger.calls), /@copilot/);
  const own = run("select", { env, config: { content: "bad", recentIssues: 1, recentFixes: 1 } });
  assert.equal(prComments(own.calls).includes("@copilot"), false); assert.match(own.out, /hold/);
  assert.match(statusPosts(own.calls), /세션 예산\(2\) 소진/);
});
test("신뢰: 타인이 만든 상태 이슈는 쓰지 않고 새로 만들며, 타인이 먼저 단 같은 줄은 중복 판정에 쓰지 않는다", () => {
  const line = "⚠️ PR #12: catblog 챕터(demo-post)를 바꾸지만 열린 마커 이슈로 연결되지 않음 — 건드리지 않음";
  const base = { issueAuthor: "mallory" }; // 마커 이슈가 신뢰되지 않아 매핑 불명 → 경고가 알림으로 나간다
  const fakeStatus = run("select", { env: ON, config: { ...base, statusIssueUser: "mallory" } });
  const made = fakeStatus.calls.find((c) => c.m === "POST" && c.path === "/repos/o/r/issues");
  assert.ok(made && /catblog-status/.test(made.body), "자기 상태 이슈를 새로 만든다");
  assert.equal(statusPosts(fakeStatus.calls), "", "타인의 이슈(#99)에는 쓰지 않는다");
  assert.match(statusPosts(run("select", { env: ON, config: { ...base, statusComments: [{ body: line, ...mallory }] } }).calls), /PR #12/);
  assert.equal(statusPosts(run("select", { env: ON, config: { ...base, statusComments: [{ body: line }] } }).calls), "", "소유자가 이미 남긴 줄은 다시 달지 않는다");
});
test("스팸 방어: PR 댓글이 500건을 넘으면 그 PR 만 판단 보류(error) — 병합·닫기 없이 다음 실행으로", () => {
  const r = run("select", { env: ON, config: { flood: { prComments: 650 } } });
  assert.match(r.out, /\*\*error\*\*[\s\S]*끝까지 읽지 못함/); assert.equal(r.outputs.selected, "false");
  assert.deepEqual(nonStatus(r.calls), []);
});
test("스팸 방어: 타인의 저장소 댓글 스팸(500건 초과)은 세션 예산 집계에 영향이 없다 — 신뢰 작성자 본인의 댓글만 읽어 수정 요청을 보낸다", () => {
  const r = run("select", { env: ON, config: { content: "bad", flood: { repoComments: 650 }, ownFlood: 10 } });
  assert.match(prComments(r.calls), /@copilot/);
  assert.equal(r.calls.some((c) => c.path === "/repos/o/r/issues/comments"), false, "저장소 전체 댓글 목록을 읽지 않는다");
});
test("스팸 방어: 본인 댓글 조회가 실패하면 저장소 전체 댓글 목록으로 대신하고, 그것도 스팸으로 잘리면 세션 예산을 알 수 없어 수정 요청을 보내지 않는다", () => {
  assert.match(prComments(run("select", { env: ON, config: { content: "bad", ownCommentsFail: true } }).calls), /@copilot/);
  const r = run("select", { env: ON, config: { content: "bad", ownCommentsFail: true, flood: { repoComments: 650 } } });
  assert.equal(prComments(r.calls).includes("@copilot"), false); assert.match(r.out, /\*\*error\*\*/);
});
test("마커 위조 방어: 렌더 위반 사유에 섞인 마커 문자열은 엔티티로 무력화되고 봇 댓글의 마커는 자기 한 줄뿐", () => {
  const rr = { ok: false, issues: [{ page: "chapters/catblog-demo-post/index.html", msg: "[본문] x <!-- catblog-fix-round --> y\n<!-- catblog-fix-round -->" }] };
  const r = run("finish", { env: { ...ON, ...FIN, RENDER_OUTCOME: "failure" }, config: { renderReport: rr } });
  const body = JSON.parse(r.calls.find((c) => c.m === "POST" && c.path === "/repos/o/r/issues/12/comments").body).body;
  assert.equal(body.split("\n").filter((l) => l.trim() === FIX).length, 1);
  assert.match(body, /&lt;!-- catblog-fix-round --&gt;/);
});
test("trust·safeText 단위: 마커는 한 줄 전체만, 작성자는 소유자·OWNER 연관만, 주석 여닫기·멘션·워크플로 명령은 무력화", () => {
  assert.equal(hasMarker(`x\n${FIX}\ny`, FIX), true); assert.equal(hasMarker(`text ${FIX} text`, FIX), false); assert.equal(hasMarker(`${FIX}x`, FIX), false);
  assert.equal(trustedLogin("Owner/repo", {}), "owner"); assert.equal(trustedLogin("o/r", { CATBLOG_ISSUE_AUTHOR: "Bot-X" }), "bot-x");
  assert.equal(isTrusted({ user: { login: "O" } }, "o"), true); assert.equal(isTrusted({ user: { login: "mallory" }, author_association: "OWNER" }, "o"), true);
  assert.equal(isTrusted({ user: { login: "mallory" }, author_association: "MEMBER" }, "o"), false); assert.equal(isTrusted({ user: { login: "github-actions[bot]" } }, "o"), false);
  const cs = [{ user: { login: "o" }, body: FIX }, { user: { login: "mallory" }, body: FIX }, { user: { login: "o" }, body: `a ${FIX}` }];
  assert.equal(trustedMarked(cs, FIX, "o").length, 1);
  const s = safeText("<!-- catblog-fix-round --> @user ::error::x #12 [a](b)");
  assert.equal(s.includes("<!--"), false); assert.equal(s.includes("-->"), false); assert.equal(/@(?!\u200b)/.test(s), false); assert.equal(s.includes("::"), false);
  assert.equal(defangMarkup("<!--x-->"), "&lt;!--x--&gt;");
});

// ================= 추가 시나리오: 다건 처리·매핑·GC·superseded·라벨·오류 격리 =================
const unlinkedPr = (number, files, ref = "copilot/unlinked") => ({ number, draft: true, node_id: "PR_u", body: "이슈 링크 없음", state: "open", user: { login: "Copilot", type: "Bot" }, labels: [], created_at: new Date().toISOString(), updated_at: new Date(Date.now() - 3600e3).toISOString(), changed_files: files.length, base: { ref: "master" }, head: { sha: "c".repeat(40), ref, repo: { full_name: "o/r" } }, files });
const chapterFiles = (slug) => [{ filename: `_chapters/catblog-${slug}.md`, status: "added" }, { filename: `_chapters_en/catblog-${slug}.md`, status: "added" }];
const second = { slug: "other-post", pr: { number: 13 }, issue: { number: 8 } }, third = { slug: "third-post", pr: { number: 14 }, issue: { number: 9 } };

test("다건: 한 실행에 PR 1건만 — 번호가 가장 작은 후보를 고르고 나머지는 다음 실행으로(조회조차 하지 않음)", () => {
  const r = run("select", { env: ON, config: { extra: [second, third] } });
  assert.equal(r.outputs.pr, "12"); assert.equal(r.outputs.selected, "true");
  assert.equal(r.calls.some((c) => /\/(pulls|issues)\/1[34]\b/.test(c.path)), false);
  const swapped = run("select", { env: ON, config: { pr: { number: 20 }, extra: [third, second] } });
  assert.equal(swapped.outputs.pr, "13", "목록 순서와 무관하게 번호 오름차순으로 처리");
});
test("다건: 앞 PR 이 수정 요청·skip 으로 끝나면 다음 PR 을 고른다(앞 PR 이 뒤를 막지 않음)", () => {
  const r = run("select", { env: ON, config: { content: "bad", extra: [second] } });
  assert.match(prComments(r.calls), /@copilot/); assert.equal(r.outputs.pr, "13"); assert.equal(r.outputs.live, "true");
  const busy = run("select", { env: ON, config: { timeline: "working", extra: [second] } });
  assert.equal(busy.outputs.pr, "13");
});
test("다건 canary: 지정 PR 을 먼저 처리하고, 지정 PR 이 후보가 아니면 다른 PR 은 판정만(live=false · 쓰기 없음)", () => {
  const first = run("select", { env: { CATBLOG_AUTOPUBLISH: "canary:14" }, config: { extra: [second, third] } });
  assert.equal(first.outputs.pr, "14"); assert.equal(first.outputs.live, "true");
  const fallback = run("select", { env: { CATBLOG_AUTOPUBLISH: "canary:14" }, config: { extra: [second, { ...third, timeline: "working" }] } });
  assert.equal(fallback.outputs.pr, "12"); assert.equal(fallback.outputs.live, "false"); assert.deepEqual(writes(fallback.calls), []);
  const notCand = run("select", { env: { CATBLOG_AUTOPUBLISH: "canary:13" }, config: { content: "bad" } });
  assert.match(notCand.out, /would-reject/); assert.deepEqual(writes(notCand.calls), [], "지정하지 않은 PR 은 검증 실패여도 댓글·닫기를 하지 않음");
});
test("judge(플래그 없음): 모든 후보를 판정해 한 번에 보여준다", () => {
  const r = run("judge", { config: { extra: [second, third] } });
  for (const n of ["#12", "#13", "#14"]) assert.match(r.out, new RegExp(`${n} .*would-merge`));
  assert.deepEqual(writes(r.calls), []);
});
test("매핑: Fixes 링크가 없어도 변경 파일의 slug 로 마커 이슈에 연결 · 라벨 없는 이슈를 가리키면 연결 불명으로 알린다", () => {
  const viaPath = run("select", { env: ON, config: { pr: { body: "링크 없음" } } });
  assert.equal(viaPath.outputs.pr, "12"); assert.equal(viaPath.outputs.issue, "7");
  const noLabel = run("select", { env: ON, config: { issue: { labels: [] } } });
  assert.equal(noLabel.outputs.selected, "false"); assert.match(statusPosts(noLabel.calls), /PR #12[\s\S]*열린 마커 이슈로 연결되지 않음/);
});
test("매핑: 이슈 연결이 없는 Copilot catblog PR 은 알림만, catblog 와 무관한 PR(Academy·사람 PR)은 조용히 무시", () => {
  const ignored = run("select", { env: ON, config: { otherPrs: [unlinkedPr(41, [{ filename: "_chapters/academy-foo.md", status: "added" }]), unlinkedPr(42, chapterFiles("x"), "feature/x")] } });
  assert.equal(statusPosts(ignored.calls), ""); assert.equal(ignored.outputs.pr, "12");
  const warn = run("select", { env: ON, config: { otherPrs: [unlinkedPr(40, chapterFiles("unknown-post"))] } });
  assert.match(statusPosts(warn.calls), /PR #40[\s\S]*unknown-post[\s\S]*열린 마커 이슈로 연결되지 않음/); assert.equal(warn.outputs.pr, "12");
  assert.equal(sig(warn.calls).some((x) => x.includes("/pulls/40") && x.startsWith("PATCH")), false);
});
test("GC: 열린 마커 이슈에 PR 이 3시간 넘게 없으면 닫고 drain(on 만) — dry·canary 는 would-close-issue, 3시간 전·hold 는 그대로", () => {
  const on = run("select", { env: ON, config: { noPr: true } });
  assert.ok(sig(on.calls).includes("PATCH /repos/o/r/issues/7") && /catblog-validation/.test(prComments(on.calls, 7)) && /not_planned/.test(on.calls.find((c) => c.m === "PATCH").body));
  assert.equal(on.outputs.drain, "true"); assert.match(statusPosts(on.calls), /이슈 #7 에 PR 이 없어 닫음/);
  for (const v of ["dry", "canary:13"]) { const r = run("select", { env: { CATBLOG_AUTOPUBLISH: v }, config: { noPr: true } }); assert.deepEqual(writes(r.calls), [], v); assert.match(r.out, /would-close-issue/, v); }
  assert.deepEqual(writes(run("select", { env: ON, config: { noPr: true, issue: { ageH: 1 } } }).calls), []);
  assert.deepEqual(writes(run("select", { env: ON, config: { noPr: true, issue: { labels: ["catblog-sync", "hold"] } } }).calls), []);
});
test("GC: 이슈로 연결되지 않은 catblog PR 이 있으면 진행 중 작업을 취소하지 않도록 정리를 보류(gc-hold)한다", () => {
  const r = run("select", { env: ON, config: { noPr: true, otherPrs: [unlinkedPr(40, chapterFiles("unknown-post"))] } });
  assert.match(r.out, /gc-hold/); assert.equal(sig(r.calls).includes("PATCH /repos/o/r/issues/7"), false);
  assert.match(statusPosts(r.calls), /PR #40/);
});
test("superseded: 이미 게시된 slug 의 PR 은 닫고 브랜치를 지운다(on) — dry 는 would-close 만", () => {
  const on = run("select", { env: ON, config: { published: true } });
  assert.ok(sig(on.calls).includes("PATCH /repos/o/r/pulls/12") && sig(on.calls).includes("DELETE /repos/o/r/git/refs/heads/copilot/demo")); assert.match(prComments(on.calls), /superseded/);
  const dry = run("select", { config: { published: true } });
  assert.deepEqual(writes(dry.calls), []); assert.match(dry.out, /would-close/);
});
test("라벨: 변수가 dry·canary·on 일 때만 없는 라벨을 만든다(미설정·off·--dry-run·PAT 없음·선택 안 한 명령은 쓰기 0건) — 실패해도 판정은 계속", () => {
  const miss = { repoLabels: ["catblog-sync"] }, want = ["automated", "catblog-status", "catblog-failed", "hold"];
  for (const v of ["dry", "on", "canary:12"]) {
    const r = run("select", { env: { CATBLOG_AUTOPUBLISH: v }, config: miss });
    assert.deepEqual(r.created, want, v); assert.deepEqual(writes(r.calls).filter((c) => c.path !== "/repos/o/r/labels"), [], `${v}: 라벨 외 쓰기 없음`);
  }
  assert.deepEqual(run("select", { config: miss }).created, []);
  assert.deepEqual(run("select", { env: { CATBLOG_AUTOPUBLISH: "off" }, config: miss }).created, []);
  assert.deepEqual(run("select", { env: { CATBLOG_AUTOPUBLISH: "on" }, config: miss, args: "--dry-run" }).created, []);
  assert.deepEqual(run("select", { env: { CATBLOG_AUTOPUBLISH: "dry" }, config: { ...miss, patInUse: false } }).created, []);
  assert.deepEqual(run("judge", { env: { CATBLOG_AUTOPUBLISH: "dry" }, config: miss }).created, []);
  const failing = run("select", { env: ON, config: { ...miss, failOn: ["POST /repos/o/r/labels"] } });
  assert.match(failing.err, /라벨 확인·생성 실패/); assert.equal(failing.outputs.selected, "true");
});
test("격리: PR 닫기가 실패하면 이슈를 닫지 않고(고아 PR 방지) 그 PR 만 error — 다음 PR 은 계속 처리", () => {
  const cs = [{ body: FIX, ageH: 20 }, { body: FIX, ageH: 10 }];
  const r = run("select", { env: ON, config: { content: "bad", comments: cs, failOn: ["PATCH /repos/o/r/pulls/12"], extra: [second] } });
  assert.equal(r.calls.some((c) => c.path === "/repos/o/r/issues/7" && c.m === "PATCH"), false);
  assert.equal(prComments(r.calls, 7), "", "이슈에 사유 댓글도 남기지 않는다(닫히지 않은 채 매 실행 쌓이지 않도록)");
  assert.match(r.out, /#12 demo-post: \*\*error\*\*/); assert.equal(r.outputs.pr, "13");
  assert.match(statusPosts(r.calls), /PR #12 처리 중 오류/);
});
test("격리: 상태 이슈 알림이 실패해도 병합 결과는 그대로 — 경고로만 기록", () => {
  const r = run("finish", { env: { ...ON, ...FIN }, config: { failOn: ["POST /repos/o/r/issues/99/comments"] } });
  assert.equal(r.outputs.merged, "true"); assert.match(r.err, /상태 이슈 알림 실패/); assert.equal(r.status, 0);
});
test("finish: 병합 직전 조회가 실패하면 error 로 기록하고 단계를 실패(exit 1)로 표시 — PR 에는 쓰지 않고 작업 트리의 두 파일은 지운다", () => {
  const r = run("finish", { env: { ...ON, ...FIN }, config: { failOn: ["GET /repos/o/r/pulls/12=404"] } });
  assert.match(r.out, /\*\*error\*\*/); assert.equal(r.outputs.merged, "false"); assert.equal(r.exitCode, 1);
  assert.deepEqual(nonStatus(r.calls), []); assert.deepEqual(r.tree, { ko: false, en: false });
  assert.match(statusPosts(r.calls), /PR #12 처리 중 오류/);
});
test("finish: ready 전환(GraphQL) 실패도 병합 실패로 세어 알린다(PR 은 그대로, 다음 실행이 재시도)", () => {
  const r = run("finish", { env: { ...ON, ...FIN }, config: { failOn: ["POST /graphql"] } });
  assert.match(r.out, /\*\*merge-failed\*\*/); assert.match(prComments(r.calls), /catblog-merge-failure[\s\S]*1\/3/); assert.equal(r.calls.some((c) => c.path.endsWith("/merge")), false);
});
test("finish: 빌드·검사 중 PR head 가 바뀌었으면 실패로 닫거나 수정 요청하지 않는다(hold)", () => {
  const rr = { ok: false, issues: [{ page: "chapters/catblog-demo-post/index.html", msg: "[본문] 위험한 요소 <script>" }] };
  const r = run("finish", { env: { ...ON, ...FIN, RENDER_OUTCOME: "failure" }, config: { renderReport: rr, pr: { headShaAtFinish: "b".repeat(40) } } });
  assert.match(r.out, /\*\*hold\*\*/); assert.deepEqual(nonStatus(r.calls), []);
});
test("finish: 마지막 Pages 배포가 실패면 병합을 보류하고 복구 명령을 알린다", () => {
  const r = run("finish", { env: { ...ON, ...FIN }, config: { runs: "failed" } });
  assert.equal(r.calls.some((c) => c.path.endsWith("/merge")), false);
  assert.match(statusPosts(r.calls), /gh workflow run jekyll-gh-pages\.yml --ref master/);
});
test("select: 잘못된 UTF-8 바이트·size 불일치는 거부 — 검증한 텍스트와 병합될 바이트가 같아야 한다", () => {
  const bad = Buffer.concat([Buffer.from("---\ntitle: x\n---\n"), Buffer.from([0xff, 0xfe, 0x41])]).toString("base64");
  assert.match(prComments(run("select", { env: ON, config: { koRaw: bad } }).calls), /UTF-8 이 아닌 바이트/);
  assert.match(prComments(run("select", { env: ON, config: { sizeDelta: 1 } }).calls), /받은 바이트 수[\s\S]*size/);
});
test("interpretBuild: 렌더 위반의 귀속 — 이 글(kind 없음)은 pr-fail, 레이아웃은 infra, 기존 글 쪽(other)은 baseline, 해석 불가는 infra", () => {
  const d = mkdtempSync(join(tmpdir(), "catblog-ib2-"));
  try {
    for (const p of ["chapters/catblog-s", "en/chapters/catblog-s"]) { mkdirSync(join(d, p), { recursive: true }); writeFileSync(join(d, p, "index.html"), "x"); }
    const rp = join(d, "render.json"), base = { slug: "s", build: "success", images: "success", render: "failure", siteDir: d, renderReportPath: rp };
    const kind = (issues) => { writeFileSync(rp, JSON.stringify({ ok: false, issues })); return interpretBuild(base).kind; };
    assert.equal(kind([{ page: "p", msg: "m" }]), "pr-fail");
    assert.equal(kind([{ page: "p", msg: "m", kind: "other" }, { page: "p", msg: "m" }]), "pr-fail", "이 글 위반이 섞이면 PR 귀속이 우선");
    assert.equal(kind([{ page: "p", msg: "m", kind: "layout" }]), "infra");
    assert.equal(kind([{ page: "p", msg: "본문 영역(chapter-body ~ chapter-pagination)을 찾지 못함", kind: "layout" }, { page: "p", msg: "[본문] 닫히지 않은 <textarea>" }]), "pr-fail", "마커를 삼킨 원인이 이 글이면 PR 귀속 — 레이아웃 보류로 같은 PR 이 계속 선택되지 않게");
    assert.equal(kind([{ page: "index.html", msg: "기존 글 카드", kind: "other" }]), "baseline");
    assert.equal(kind([]), "infra");
    writeFileSync(rp, "{ not json"); assert.equal(interpretBuild(base).kind, "infra");
  } finally { rmSync(d, { recursive: true, force: true }); }
});
