// catblog-sync/autofix.mjs — 결정적·무해한 표기 편차만 자동 보정한다(LLM 재호출 방지). 의존성 없음.
// 보정 항목: ① date 누락 → source_published ② order → YYYYMMDD ③ onerror 오타(.class.add) ④ 원문 <style> 블록 제거
//           ⑤ 중첩 `image:` 매핑 → 한 줄 문자열 ⑥ <video><source src> → <video src>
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

// `image:` 아래 path:/alt: 중첩 매핑(업스트림 형식)을 이 사이트가 기대하는 한 줄 문자열로 바꾼다.
// 카드 썸네일(_includes/card-feed.html)이 ch.image 를 문자열 경로로 쓰기 때문이다. 매핑할 수 없으면 건드리지 않는다(validate 가 거부).
function fixImageMapping(fmBlock, eol, { slug, root }) {
  const lines = fmBlock.split(/\r?\n/);
  const i = lines.findIndex((l) => /^image:[ \t]*$/.test(l));
  if (i < 0) return null;
  let j = i + 1;
  while (j < lines.length && /^[ \t]+\S/.test(lines[j])) j++;
  if (j === i + 1) return null;
  const pathLine = lines.slice(i + 1, j).map((l) => l.match(/^[ \t]+path:[ \t]*(.+?)[ \t]*$/)).find(Boolean);
  if (!pathLine) { lines.splice(i, j - i); return { block: lines.join(eol), note: "중첩 image 매핑 제거(path 없음)" }; }
  const p = pathLine[1].replace(/^(["'])(.*)\1$/, "$2");
  const want = `/assets/catblog/${slug}/`;
  let local = null;
  if (slug && p.startsWith(want) && !p.slice(want.length).includes("/")) local = p;
  else if (slug && /^\/assets\/[^\s"']+\/([^/\s"']+)$/.test(p)) {
    const file = p.split("/").pop();
    if (root && existsSync(join(root, "assets", "catblog", slug, file))) local = `${want}${file}`;
  }
  if (!local) return null;
  lines.splice(i, j - i, `image: "${local}"`);
  return { block: lines.join(eol), note: "중첩 image 매핑 → 문자열" };
}

export function autofixOne(text, { publishedYmd, legacy = false, slug = "", root = ROOT }) {
  const changes = [];
  const parsed = parseFrontMatter(text);
  if (!parsed) return { text, changes };
  if (publishedYmd && !/^\d{4}-\d{2}-\d{2}$/.test(publishedYmd)) publishedYmd = "";
  let out = text;
  const m = out.match(/^(---\r?\n)([\s\S]*?)(\r?\n---)/);
  const eol = m[1].endsWith("\r\n") ? "\r\n" : "\n";
  let fmBlock = m[2];
  if (!/^date:\s*\S/m.test(fmBlock) && publishedYmd) {
    fmBlock = /^layout:.*$/m.test(fmBlock) ? fmBlock.replace(/^(layout:.*)$/m, (_, l) => `${l}${eol}date: ${publishedYmd}`) : `date: ${publishedYmd}${eol}${fmBlock}`;
    changes.push("date 추가");
  }
  if (!legacy && publishedYmd) {
    const want = publishedYmd.replace(/-/g, "");
    const cur = (fmBlock.match(/^order:\s*(\S+)/m) || [])[1];
    if (cur !== want) { fmBlock = /^order:/m.test(fmBlock) ? fmBlock.replace(/^order:.*$/m, `order: ${want}`) : `${fmBlock}${eol}order: ${want}`; changes.push(`order ${cur ?? "없음"} → ${want}`); }
  }
  const img = fixImageMapping(fmBlock, eol, { slug, root });
  if (img) { fmBlock = img.block; changes.push(img.note); }
  out = out.replace(m[0], () => `${m[1]}${fmBlock}${m[3]}`);
  out = mapProse(out, (p) =>
    p.replace(/\.parentNode\.class\.add\(/g, () => { changes.push("onerror 오타 보정"); return ".parentNode.classList.add("; })
     .replace(/<style\b[^>]*>[\s\S]*?<\/style>\s*/gi, () => { changes.push("원문 <style> 블록 제거"); return ""; })
     .replace(/<video\b([^>]*)>([\s\S]*?)<\/video>/gi, (all, attrs, inner) => {
       const first = inner.match(/<source\b[^>]*?\bsrc\s*=\s*"([^"]+)"[^>]*>/i);
       if (!first) return all;
       changes.push("<video><source> → <video src>");
       return `<video${/\bsrc\s*=/i.test(attrs) ? attrs : `${attrs} src="${first[1]}"`}>${inner.replace(/[ \t]*<source\b[^>]*>[ \t]*\r?\n?/gi, "")}</video>`;
     }));
  return { text: out, changes: [...new Set(changes)] };
}

export function autofix({ koText, enText, publishedYmd, legacy = false, slug = "", root = ROOT }) {
  const k = autofixOne(koText, { publishedYmd, legacy, slug, root }), e = autofixOne(enText, { publishedYmd, legacy, slug, root });
  return { koText: k.text, enText: e.text, changes: [...new Set([...k.changes, ...e.changes])] };
}

// CLI: 게시본·PR 챕터를 로컬에서 보정할 때 사용한다.
//   node tools/catblog-sync/autofix.mjs [--legacy] [--write] <slug>...     # 또는 --all (manifest 의 모든 slug)
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const argv = process.argv.slice(2), legacy = argv.includes("--legacy"), write = argv.includes("--write");
  const manifest = readJson(join(SYNC_DIR, "incoming", "_manifest.json"), { items: [] });
  const slugs = argv.includes("--all") ? manifest.items.map((i) => i.slug) : argv.filter((a) => !a.startsWith("--"));
  for (const slug of slugs) {
    const kp = findChapter(join(ROOT, "_chapters"), slug), ep = findChapter(join(ROOT, "_chapters_en"), slug);
    if (!kp || !ep) { console.log(`skip ${slug}: 챕터 없음`); continue; }
    const k = readFileSync(kp, "utf8"), e = readFileSync(ep, "utf8");
    const pub = manifest.items.find((i) => i.slug === slug)?.source_published || parseFrontMatter(k)?.fm.source_published;
    const r = autofix({ koText: k, enText: e, publishedYmd: pub, legacy, slug, root: ROOT });
    console.log(`${r.changes.length ? "FIX " : "ok  "} ${slug} ${r.changes.join(", ")}`);
    if (write && r.changes.length) { writeFileSync(kp, r.koText); writeFileSync(ep, r.enText); }
  }
}
