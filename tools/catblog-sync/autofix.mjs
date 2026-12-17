// catblog-sync/autofix.mjs — 결정적·무해한 표기 편차만 자동 보정한다(LLM 재호출 방지). 의존성 없음.
// 보정 항목: ① date 누락 → source_published ② order → YYYYMMDD ③ onerror 오타(.class.add) ④ 원문 <style> 블록 제거
// 그 외(구조·출처·보안 위반)는 보정하지 않고 validate.mjs 가 거부한다.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, SYNC_DIR, parseFrontMatter, findChapter, readJson } from "./lib/util.mjs";

function segments(text) {
  const segs = []; let cur = []; let inF = false, ch = "", len = 0;
  const push = (fence) => { if (cur.length) segs.push({ fence, text: cur.join("\n") }); cur = []; };
  for (const line of text.split("\n")) {
    if (!inF) {
      const m = line.match(/^\s{0,3}(`{3,}|~{3,})/);
      if (m) { push(false); inF = true; ch = m[1][0]; len = m[1].length; cur.push(line); continue; }
      cur.push(line);
    } else {
      cur.push(line);
      const c = line.match(/^\s{0,3}(`{3,}|~{3,})\s*$/);
      if (c && c[1][0] === ch && c[1].length >= len) { push(true); inF = false; }
    }
  }
  push(inF);
  return segs;
}
const mapProse = (text, fn) => segments(text).map((s) => (s.fence ? s.text : fn(s.text))).join("\n");

export function autofixOne(text, { publishedYmd, legacy = false }) {
  const changes = [];
  const parsed = parseFrontMatter(text);
  if (!parsed) return { text, changes };
  let out = text;
  const m = out.match(/^(---\r?\n)([\s\S]*?)(\r?\n---)/);
  let fmBlock = m[2];
  if (!/^date:\s*\S/m.test(fmBlock) && publishedYmd) {
    fmBlock = /^layout:.*$/m.test(fmBlock) ? fmBlock.replace(/^(layout:.*)$/m, `$1\ndate: ${publishedYmd}`) : `date: ${publishedYmd}\n${fmBlock}`;
    changes.push("date 추가");
  }
  if (!legacy && publishedYmd) {
    const want = publishedYmd.replace(/-/g, "");
    const cur = (fmBlock.match(/^order:\s*(\S+)/m) || [])[1];
    if (cur !== want) { fmBlock = /^order:/m.test(fmBlock) ? fmBlock.replace(/^order:.*$/m, `order: ${want}`) : `${fmBlock}\norder: ${want}`; changes.push(`order ${cur ?? "없음"} → ${want}`); }
  }
  out = out.replace(m[0], `${m[1]}${fmBlock}${m[3]}`);
  const before = out;
  out = mapProse(out, (p) =>
    p.replace(/\.parentNode\.class\.add\(/g, ".parentNode.classList.add(")
     .replace(/<style\b[^>]*>[\s\S]*?<\/style>\s*/gi, () => { changes.push("원문 <style> 블록 제거"); return ""; }));
  if (out !== before && !changes.includes("onerror/스타일 정리")) changes.push("onerror/스타일 정리");
  return { text: out, changes: [...new Set(changes)] };
}

export function autofix({ koText, enText, publishedYmd, legacy = false }) {
  const k = autofixOne(koText, { publishedYmd, legacy }), e = autofixOne(enText, { publishedYmd, legacy });
  return { koText: k.text, enText: e.text, changes: [...new Set([...k.changes, ...e.changes])] };
}

// CLI: 레거시 번들 PR 의 챕터를 로컬에서 보정할 때 사용한다.
//   node tools/catblog-sync/autofix.mjs --legacy --write <slug>...     # 또는 --all (manifest 의 모든 slug)
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const argv = process.argv.slice(2), legacy = argv.includes("--legacy"), write = argv.includes("--write");
  const manifest = readJson(join(SYNC_DIR, "incoming", "_manifest.json"), { items: [] });
  const slugs = argv.includes("--all") ? manifest.items.map((i) => i.slug) : argv.filter((a) => !a.startsWith("--"));
  for (const slug of slugs) {
    const kp = findChapter(join(ROOT, "_chapters"), slug), ep = findChapter(join(ROOT, "_chapters_en"), slug);
    if (!kp || !ep) { console.log(`skip ${slug}: 챕터 없음`); continue; }
    const k = readFileSync(kp, "utf8"), e = readFileSync(ep, "utf8");
    const pub = manifest.items.find((i) => i.slug === slug)?.source_published || parseFrontMatter(k)?.fm.source_published;
    const r = autofix({ koText: k, enText: e, publishedYmd: pub, legacy });
    console.log(`${r.changes.length ? "FIX " : "ok  "} ${slug} ${r.changes.join(", ")}`);
    if (write && r.changes.length) { writeFileSync(kp, r.koText); writeFileSync(ep, r.enText); }
  }
}
