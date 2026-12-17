// tools/catblog-sync/test/workflow.test.mjs — 워크플로(.github/workflows/catblog-*.yml)의 정적 불변식, `if:` 진리표, run 블록의 셸 로직(입력 검증·인자 배열·모드 결정·revert 멱등성).
// YAML 라이브러리 없이 이 저장소의 들여쓰기 규칙에 맞춘 최소 해석기를 쓴다. 셸 로직은 bash 가 있을 때만 실행한다(없으면 건너뜀 — CATBLOG_TEST_BASH 로 지정 가능).
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { autopublishPolicy } from "../lib/util.mjs";

const WF = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", ".github", "workflows");
const FILES = ["catblog-publish.yml", "catblog-sync.yml", "catblog-reconcile.yml", "catblog-revert.yml"];
const text = (f) => readFileSync(join(WF, f), "utf8").replace(/\r\n/g, "\n");

// ---- 최소 해석기 ----
// 'steps:' 아래 6칸 들여쓴 '- ' 항목을 텍스트 블록으로 나눈다. 반환: { name, text, run, uses }[]
function steps(file) {
  const lines = text(file).split("\n"), out = [];
  let cur = null;
  for (const line of lines) {
    if (/^      - /.test(line)) { cur = { lines: [line] }; out.push(cur); continue; }
    if (cur && (line === "" || /^ {7,}/.test(line) || /^\s*#/.test(line))) { cur.lines.push(line); continue; }
    cur = null; // 들여쓰기가 줄어들면(다음 잡·키) 단계 끝
  }
  return out.map((s) => {
    const body = s.lines.join("\n");
    const name = body.match(/^\s*(?:- )?name: (.+)$/m)?.[1].trim() ?? null;
    const uses = body.match(/^\s*(?:- )?uses: (\S+)/m)?.[1] ?? null;
    const lm = body.match(/^( +)run: \|\n([\s\S]*)$/m);
    let run = null;
    if (lm) {
      const ind = lm[1].length + 2, rows = [];
      for (const l of lm[2].split("\n")) { if (l.trim() === "" ) { rows.push(""); continue; } if (l.length - l.trimStart().length < ind) break; rows.push(l.slice(ind)); }
      run = rows.join("\n").replace(/\n+$/, "\n");
    } else { const one = body.match(/^\s*(?:- )?run: (.+)$/m); if (one) run = one[1] + "\n"; }
    return { name, text: body, run, uses };
  });
}
const step = (file, name) => { const s = steps(file).find((x) => x.name === name); assert.ok(s?.run, `${file}: '${name}' 단계의 run 블록을 찾지 못함`); return s; };

// ---- GitHub 표현식 `if:` 평가기(이 저장소가 쓰는 부분집합: 문자열·식별자·== != && || ! ()·cancelled()) ----
function evalIf(src, ctx) {
  const toks = src.match(/'(?:[^']|'')*'|&&|\|\||==|!=|!|\(|\)|[A-Za-z_][\w.]*/g) ?? [];
  let i = 0;
  const lookup = (p) => p.split(".").reduce((o, k) => (o == null || typeof o !== "object" ? null : (k in o ? o[k] : null)), ctx) ?? null;
  const truthy = (v) => !(v === null || v === false || v === 0 || v === "");
  const n = (v) => (v === null ? 0 : v === true ? 1 : v === false ? 0 : typeof v === "number" ? v : v.trim() === "" ? 0 : Number(v));
  const eq = (a, b) => (typeof a === "string" && typeof b === "string" ? a.toLowerCase() === b.toLowerCase() : n(a) === n(b));
  const or = () => { let v = and(); while (toks[i] === "||") { i++; const r = and(); v = truthy(v) ? v : r; } return v; };
  const and = () => { let v = cmp(); while (toks[i] === "&&") { i++; const r = cmp(); v = truthy(v) ? r : v; } return v; };
  const cmp = () => { const a = unary(); if (toks[i] === "==" || toks[i] === "!=") { const op = toks[i++], b = unary(); return op === "==" ? eq(a, b) : !eq(a, b); } return a; };
  const unary = () => { if (toks[i] === "!") { i++; return !truthy(unary()); } return prim(); };
  const prim = () => {
    const t = toks[i++];
    if (t === "(") { const v = or(); assert.equal(toks[i++], ")"); return v; }
    if (t.startsWith("'")) return t.slice(1, -1).replace(/''/g, "'");
    if (t === "cancelled" && toks[i] === "(") { i += 2; return false; }
    return lookup(t);
  };
  const v = or(); assert.equal(i, toks.length, `해석하지 못한 토큰: ${toks.slice(i).join(" ")}`);
  return truthy(v);
}
const jobIf = (file, job) => { const m = text(file).match(new RegExp(`^  ${job}:\\n(?:    [^\\n]*\\n)*?    if: \\$\\{\\{ (.+) \\}\\}$`, "m")); assert.ok(m, `${file}: ${job} 잡의 if 를 찾지 못함`); return m[1]; };
const ctxOf = ({ event = "schedule", ref = "master", dry, variable, sync } = {}) => ({ github: { event_name: event, ref_name: ref, event: { repository: { default_branch: "master" } } }, inputs: dry === undefined ? {} : { dry_run: dry }, vars: { ...(variable === undefined ? {} : { CATBLOG_AUTOPUBLISH: variable }), ...(sync === undefined ? {} : { CATBLOG_SYNC: sync }) } });

// ================= 정적 불변식 =================
test("동시성: 상태 그룹은 queue: max·cancel-in-progress: false, revert 는 별도 그룹(진행 중 게시 실행에 밀려 취소되지 않게)", () => {
  for (const f of ["catblog-publish.yml", "catblog-sync.yml", "catblog-reconcile.yml"]) {
    const c = text(f).match(/^concurrency:\n((?:  .*\n)+)/m)?.[1] ?? "";
    assert.match(c, /group: catblog-state(?:\s+#.*)?\n/, f); assert.match(c, /cancel-in-progress: false(?:\s+#.*)?\n/, f); assert.match(c, /queue: max\b/, f);
  }
  const rv = text("catblog-revert.yml").match(/^concurrency:\n((?:  .*\n)+)/m)[1];
  assert.match(rv, /group: catblog-revert(?:\s+#.*)?\n/); assert.match(rv, /cancel-in-progress: false(?:\s+#.*)?\n/); assert.match(rv, /queue: max\b/);
  for (const f of FILES) assert.doesNotMatch(text(f), /cancel-in-progress: true/, f);
});
test("체크아웃: 모든 actions/checkout 이 기본 브랜치의 현재 끝을 명시(대기열에서 오래 기다린 실행이 오래된 sha 로 돌지 않게)", () => {
  for (const f of FILES) {
    const cs = steps(f).filter((s) => s.uses?.startsWith("actions/checkout"));
    assert.ok(cs.length > 0, f);
    for (const c of cs) assert.match(c.text, /ref: \$\{\{ github\.event\.repository\.default_branch \}\}/, `${f}: ${c.text.slice(0, 80)}`);
  }
});
test("PR 내용을 다루는 workflow 는 PR 이벤트로 돌지 않고 PR 브랜치를 체크아웃하지 않으며, run 블록에 표현식을 직접 넣지 않는다(env 경유)", () => {
  for (const f of FILES) {
    const t = text(f);
    assert.doesNotMatch(t, /^\s+pull_request(_target)?:/m, f);
    assert.doesNotMatch(t, /github\.event\.pull_request|github\.head_ref|head\.sha|head\.ref/, f);
    for (const s of steps(f)) if (s.run) assert.equal(s.run.includes("${{"), false, `${f}: '${s.name}' 의 run 에 \${{ }} 가 있음(스크립트 주입 경로 — env 로 전달할 것)`);
  }
});
test("토큰 범위(publish): PAT 는 select·finish·drain 단계에만 — Jekyll·Pages 설정·이미지·렌더 검사 단계에는 secrets 가 없다", () => {
  const all = steps("catblog-publish.yml"), withPat = all.filter((s) => s.text.includes("secrets.CATBLOG_AGENT_TOKEN"));
  assert.deepEqual(withPat.map((s) => s.name), ["Select one candidate PR (static checks)", "Finish (merge or reject)", "Delegate next pending posts (drain backlog)"]);
  for (const s of all.filter((x) => x.uses || /Build|Render|Check rendered|Baseline|Remove the PR/.test(x.name ?? ""))) assert.doesNotMatch(s.text, /secrets\.|github\.token/, s.name);
  const gate = text("catblog-publish.yml").match(/^  gate:\n([\s\S]*?)^  post:/m)[1];
  assert.doesNotMatch(gate, /contents: write/, "PR 내용을 처리하는 잡은 contents: read 만");
});
test("타임아웃: select·finish·빌드·이미지 검사 단계에 timeout-minutes (PR 유래 입력이 잠금을 오래 잡지 않게)", () => {
  const all = steps("catblog-publish.yml");
  for (const name of ["Select one candidate PR (static checks)", "Finish (merge or reject)", "Build with Jekyll", "Baseline build (without the PR)", "Render invariants (built HTML of the new post)", "Check rendered image URLs (same as the production deploy job)"]) {
    const s = all.find((x) => x.name === name); assert.ok(s, name); assert.match(s.text, /timeout-minutes: \d+/, name);
  }
  assert.match(text("catblog-publish.yml"), /^    timeout-minutes: 60$/m);
});

// ================= if: 진리표 =================
test("gate if: 변수 미설정·off 는 스케줄·이벤트 실행을 건너뛰고, dry·on·canary 는 실행(대소문자 무시 비교), 수동 dry_run=true 는 항상 판정 전용으로 실행", () => {
  const expr = jobIf("catblog-publish.yml", "gate");
  const run = (o) => evalIf(expr, ctxOf(o));
  for (const event of ["schedule", "workflow_run"]) {
    for (const [variable, want] of [[undefined, false], ["", false], ["off", false], ["OFF", false], ["dry", true], ["on", true], ["canary:12", true], ["garbage", true]]) assert.equal(run({ event, variable }), want, `${event} ${variable}`);
  }
  for (const variable of [undefined, "off", "on"]) assert.equal(run({ event: "workflow_dispatch", dry: true, variable }), true, `dispatch dry_run=true ${variable}`);
  assert.equal(run({ event: "workflow_dispatch", dry: false, variable: undefined }), false);
  assert.equal(run({ event: "workflow_dispatch", dry: false, variable: "off" }), false);
  assert.equal(run({ event: "workflow_dispatch", dry: false, variable: "on" }), true);
  assert.equal(run({ event: "schedule", ref: "feature", variable: "on" }), false, "기본 브랜치가 아니면 실행하지 않음");
  assert.equal(run({ event: "workflow_dispatch", ref: "feature", dry: true }), false);
});
test("post if: 병합했거나 drain 이 켜졌을 때만(gate 가 건너뛰면 outputs 가 비어 실행하지 않음)", () => {
  const expr = jobIf("catblog-publish.yml", "post"), ev = (o) => evalIf(expr, { needs: { gate: { outputs: o } } });
  assert.equal(ev({}), false); assert.equal(ev({ merged: "false", drain: "false" }), false);
  assert.equal(ev({ merged: "true" }), true); assert.equal(ev({ merged: "false", drain: "true" }), true);
});
test("gate outputs: merged 는 finish 의 값을 그대로, drain 은 select 나 finish 가 true 를 낸 경우에만 true", () => {
  const t = text("catblog-publish.yml"), drainExpr = t.match(/^      drain: \$\{\{ (.+) \}\}$/m)?.[1];
  assert.ok(drainExpr); assert.match(t, /^      merged: \$\{\{ steps\.finish\.outputs\.merged \}\}$/m);
  const ev = (sel, fin) => evalIf(drainExpr, { steps: { select: { outputs: sel }, finish: { outputs: fin } } });
  assert.equal(ev({}, {}), false); assert.equal(ev({ drain: "false" }, { drain: "false" }), false);
  assert.equal(ev({ drain: "true" }, {}), true); assert.equal(ev({}, { drain: "true" }), true);
});
test("sync·reconcile·revert 잡 if: 기본 브랜치에서만, sync 는 off 가 아니거나 수동 dry_run, revert 는 수동 실행만", () => {
  const sync = jobIf("catblog-sync.yml", "detect-and-delegate");
  assert.equal(evalIf(sync, ctxOf({ event: "schedule" })), true, "미설정은 드라이런으로 동작");
  assert.equal(evalIf(sync, ctxOf({ event: "schedule", sync: "off" })), false);
  assert.equal(evalIf(sync, ctxOf({ event: "workflow_dispatch", dry: true, sync: "off" })), true, "off 여도 수동 dry_run 은 읽기 전용이라 허용");
  assert.equal(evalIf(sync, ctxOf({ event: "workflow_dispatch", dry: false, sync: "off" })), false);
  assert.equal(evalIf(sync, ctxOf({ ref: "dev" })), false);
  assert.equal(evalIf(jobIf("catblog-reconcile.yml", "reconcile"), ctxOf({ ref: "dev" })), false);
  assert.equal(evalIf(jobIf("catblog-revert.yml", "revert"), ctxOf({ event: "workflow_dispatch" })), true);
  assert.match(text("catblog-revert.yml"), /^on:\n  workflow_dispatch:/m);
});

// ================= 셸 로직 =================
const BASH = [process.env.CATBLOG_TEST_BASH, "C:\\Program Files\\Git\\bin\\bash.exe", "C:\\Program Files (x86)\\Git\\bin\\bash.exe", "/bin/bash", "/usr/bin/bash"].filter(Boolean).find((p) => existsSync(p)) ?? null;
const skip = BASH ? false : "bash 를 찾지 못함(CATBLOG_TEST_BASH 로 지정)";
const sh = (script, env = {}, cwd) => { const r = spawnSync(BASH, ["-c", script], { env: { ...process.env, ...env }, cwd, encoding: "utf8" }); return { code: r.status, out: (r.stdout ?? "") + (r.stderr ?? "") }; };
const posix = (p) => p.replace(/\\/g, "/");

test("select 단계 인자: 스케줄은 select, 수동 dry_run=true 는 --dry-run, pr 은 숫자만, selftest 는 --selftest — 입력은 bash 배열로 넘겨 주입되지 않는다", { skip }, () => {
  const sel = step("catblog-publish.yml", "Select one candidate PR (static checks)").run.replace('node tools/catblog-sync/publish.mjs "${args[@]}"', 'printf "ARGS:%s\\n" "${args[*]}"');
  const base = { GITHUB_STEP_SUMMARY: "/dev/null", CATBLOG_AUTOPUBLISH: "", TRIGGER_NAME: "", EVENT: "schedule", INPUT_DRY: "", INPUT_PR: "", SELFTEST: "" };
  const go = (o) => sh(sel, { ...base, ...o });
  assert.match(go({}).out, /ARGS:select\n/);
  assert.match(go({ EVENT: "workflow_dispatch", INPUT_DRY: "true" }).out, /ARGS:select --dry-run/);
  assert.match(go({ EVENT: "workflow_dispatch", INPUT_DRY: "false" }).out, /ARGS:select\n/);
  assert.match(go({ EVENT: "workflow_dispatch", INPUT_DRY: "false", INPUT_PR: "12" }).out, /ARGS:select --pr 12/);
  assert.match(go({ EVENT: "workflow_dispatch", INPUT_DRY: "true", SELFTEST: "true" }).out, /--selftest/);
  for (const bad of ["12;rm -rf /", "$(id)", "abc", "12 13", "-1", "1\n2", "`id`", "12 --pr 13", " 12"]) { const r = go({ EVENT: "workflow_dispatch", INPUT_DRY: "false", INPUT_PR: bad }); assert.notEqual(r.code, 0, JSON.stringify(bad)); assert.doesNotMatch(r.out, /ARGS:/, JSON.stringify(bad)); }
});
test("sync 감지 단계 인자: limit 은 숫자만, force_slug 는 [a-z0-9-] 만, 드라이런(live 가 아님)이면 --check", { skip }, () => {
  const det = step("catblog-sync.yml", "Detect & stage new CAT posts (with images)").run.replace('node tools/catblog-sync/fetch.mjs "${args[@]}"', 'printf "ARGS:%s\\n" "${args[*]}"').split("if git status")[0];
  const go = (o) => sh(det, { LIMIT: "", FORCE_SLUG: "", MODE: "dry", ...o });
  assert.match(go({}).out, /ARGS:--check/);
  assert.match(go({ LIMIT: "3", FORCE_SLUG: "ok-slug", MODE: "live" }).out, /ARGS:--limit 3 --force ok-slug/);
  for (const bad of ["5; id", "x", "-5", "1 2"]) assert.notEqual(go({ LIMIT: bad }).code, 0, `limit ${bad}`);
  for (const bad of ["Bad_Slug", "../x", "-a", "a b", "a;id", "A", "a\nb"]) assert.notEqual(go({ FORCE_SLUG: bad }).code, 0, `force_slug ${JSON.stringify(bad)}`);
});
test("모드 결정 셸 로직: sync 는 정확히 on 일 때만 live, reconcile 은 SYNC·AUTOPUBLISH 가 on/canary:N 일 때 live — autopublishPolicy 와 같은 판정", { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), "catblog-mode-"));
  try {
    const mode = (file, name, env) => { const out = join(dir, "out.txt"); writeFileSync(out, ""); const r = sh(step(file, name).run, { GITHUB_OUTPUT: posix(out), GITHUB_STEP_SUMMARY: posix(join(dir, "sum.txt")), SYNC: "", AUTOPUBLISH: "", INPUT_DRY: "", EVENT: "schedule", ...env }); assert.equal(r.code, 0, r.out); return readFileSync(out, "utf8").trim().replace("mode=", ""); };
    const sync = (o) => mode("catblog-sync.yml", "Resolve mode (on=live, otherwise dry-run)", o);
    assert.equal(sync({ SYNC: "on" }), "live"); assert.equal(sync({ SYNC: "" }), "dry"); assert.equal(sync({ SYNC: "off" }), "dry"); assert.equal(sync({ SYNC: "ON" }), "dry");
    assert.equal(sync({ SYNC: "on", EVENT: "workflow_dispatch", INPUT_DRY: "true" }), "dry"); assert.equal(sync({ SYNC: "on", EVENT: "workflow_dispatch", INPUT_DRY: "false" }), "live");
    const rec = (o) => mode("catblog-reconcile.yml", "Resolve mode", { EVENT: "push", ...o });
    for (const v of [undefined, "", "off", "dry", "on", "ON", "canary:12", "canary:0", "canary:", "canary:12x", "canary:012", "canary:12\n13"]) {
      const jsLive = ["on", "canary"].includes(autopublishPolicy(v).kind);
      assert.equal(rec({ AUTOPUBLISH: v ?? "" }), jsLive ? "live" : "dry", `AUTOPUBLISH=${JSON.stringify(v)}`);
    }
    assert.equal(rec({ SYNC: "on" }), "live"); assert.equal(rec({}), "dry");
    assert.equal(rec({ EVENT: "workflow_dispatch", INPUT_DRY: "false" }), "live"); assert.equal(rec({ EVENT: "workflow_dispatch", INPUT_DRY: "true", SYNC: "on" }), "dry");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test("revert: 정확한 이름(신규·레거시)만 삭제하고 다른 글(slug=skills 에 catblog1-modern-mcs-agent-skills)은 건드리지 않으며, 멱등·입력 검증·reason 개행 제거", { skip }, () => {
  const dir = mkdtempSync(join(tmpdir(), "catblog-revert-")), bare = posix(join(dir, "origin.git")), work = posix(join(dir, "work"));
  try {
    const rev = step("catblog-revert.yml", "Unpublish").run.replace("node tools/catblog-sync/reconcile.mjs", "echo reconcile-stub");
    const g = (cmd, cwd) => sh(cmd, {}, cwd);
    g(`git init -q --bare "${bare}" && git init -q -b master "${work}"`);
    const seed = g(`git config user.name t && git config user.email t@t && mkdir -p _chapters _chapters_en tools/catblog-sync assets/catblog/foo && echo a > _chapters/catblog12-foo.md && echo b > _chapters_en/catblog12-foo.md && echo c > _chapters/catblog-other.md && echo d > _chapters/catblog1-modern-mcs-agent-skills.md && echo e > _chapters_en/catblog1-modern-mcs-agent-skills.md && echo i > assets/catblog/foo/x.png && echo '{}' > tools/catblog-sync/state.json && git add -A && git commit -qm init && git remote add origin "${bare}" && git push -q -u origin master`, work);
    assert.equal(seed.code, 0, seed.out);
    const env = { SLUG: "foo", REASON: "잘못된 번역\ninjected: yes", REMOVE_ASSETS: "false", DEFAULT_BRANCH: "master" };
    const r1 = sh(rev, env, work); assert.equal(r1.code, 0, r1.out);
    assert.equal(existsSync(join(work, "_chapters", "catblog12-foo.md")) || existsSync(join(work, "_chapters_en", "catblog12-foo.md")), false, "레거시 이름 게시본 삭제");
    const subject = g("git log -1 --format=%s", work).out.trim(); assert.ok(!subject.includes("\n") && subject.includes("injected: yes"), subject);
    const r2 = sh(rev, env, work); assert.equal(r2.code, 0, r2.out); assert.match(r2.out, /이미 없음/, "다시 실행해도 성공(멱등)");
    // slug=skills: `catblog[0-9]*-skills` 글롭이었다면 catblog1-modern-mcs-agent-skills 까지 지웠을 것
    const r3 = sh(rev, { ...env, SLUG: "skills" }, work); assert.equal(r3.code, 0, r3.out);
    assert.equal(g("test -e _chapters/catblog1-modern-mcs-agent-skills.md && test -e _chapters_en/catblog1-modern-mcs-agent-skills.md && test -e _chapters/catblog-other.md && test -e assets/catblog/foo/x.png", work).code, 0, "다른 글·이미지는 그대로");
    for (const bad of ["../x", "Foo", "a b", "-a", ""]) assert.notEqual(sh(rev, { ...env, SLUG: bad }, work).code, 0, `slug ${JSON.stringify(bad)}`);
    const r4 = sh(rev, { ...env, REMOVE_ASSETS: "true" }, work); assert.equal(r4.code, 0, r4.out);
    assert.equal(existsSync(join(work, "assets", "catblog", "foo")), false, "remove_assets=true 면 이미지 삭제");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
