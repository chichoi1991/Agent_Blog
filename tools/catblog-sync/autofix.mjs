// catblog-sync/autofix.mjs — 결정적·무해한 표기 편차의 "교정 제안"을 만든다. 의존성 없음.
// 제안 항목: ① date 누락 → source_published ② order → YYYYMMDD ③ onerror 오타(.class.add) ④ 원문 <style> 블록 제거
//          ⑤ 중첩 `image:` 매핑 → 한 줄 문자열 ⑥ <video> 블록 → 일반 https 링크(영상 요소는 금지)
// Phase 1 의 게시 봇은 이 결과를 PR 브랜치에 쓰지 않는다(검증한 내용과 병합되는 내용이 달라질 수 있어서). 수정 요청 댓글에 넣을
// 정확한 교정 안내(hints)와 로컬 CLI(`--write`)·제안 diff 용도로만 쓴다. 그 외(구조·출처·보안 위반)는 validate.mjs 가 거부한다.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { ROOT, SYNC_DIR, parseFrontMatter, findChapter, readJson, isMain } from "./lib/util.mjs";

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
  if (!pathLine) { lines.splice(i, j - i); return { block: lines.join(eol), note: "중첩 image 매핑 제거(path 없음)", hint: "`image:` 아래 중첩 매핑(`path:`/`alt:`)을 통째로 지운다(`image` 키는 쓰지 않아도 됨)" }; }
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
  return { block: lines.join(eol), note: "중첩 image 매핑 → 문자열", hint: `\`image:\` 아래 \`path:\`/\`alt:\` 3줄을 지우고 한 줄 \`image: "${local}"\` 로 바꾼다` };
}

export function autofixOne(text, { publishedYmd, legacy = false, slug = "", root = ROOT, lang = "ko" }) {
  const changes = [], hints = [];
  const add = (change, hint) => { changes.push(change); hints.push(hint); };
  const parsed = parseFrontMatter(text);
  if (!parsed) return { text, changes, hints };
  if (publishedYmd && !/^\d{4}-\d{2}-\d{2}$/.test(publishedYmd)) publishedYmd = "";
  let out = text;
  const m = out.match(/^(---\r?\n)([\s\S]*?)(\r?\n---)/);
  const eol = m[1].endsWith("\r\n") ? "\r\n" : "\n";
  let fmBlock = m[2];
  if (!/^date:\s*\S/m.test(fmBlock) && publishedYmd) {
    fmBlock = /^layout:.*$/m.test(fmBlock) ? fmBlock.replace(/^(layout:.*)$/m, (_, l) => `${l}${eol}date: ${publishedYmd}`) : `date: ${publishedYmd}${eol}${fmBlock}`;
    add("date 추가", `front matter 에 \`date: ${publishedYmd}\` 한 줄을 추가한다(\`layout\` 바로 다음, 따옴표 없음)`);
  }
  if (!legacy && publishedYmd) {
    const want = publishedYmd.replace(/-/g, "");
    const cur = (fmBlock.match(/^order:\s*(\S+)/m) || [])[1];
    if (cur !== want) { fmBlock = /^order:/m.test(fmBlock) ? fmBlock.replace(/^order:.*$/m, `order: ${want}`) : `${fmBlock}${eol}order: ${want}`; add(`order ${cur ?? "없음"} → ${want}`, `\`order: ${want}\` 로 쓴다(따옴표 없는 정수, 발행일 YYYYMMDD)`); }
  }
  const img = fixImageMapping(fmBlock, eol, { slug, root });
  if (img) { fmBlock = img.block; add(img.note, img.hint); }
  out = out.replace(m[0], () => `${m[1]}${fmBlock}${m[3]}`);
  out = mapProse(out, (p) =>
    p.replace(/\.parentNode\.class\.add\(/g, () => { add("onerror 오타 보정", "`.parentNode.class.add(` 를 `.parentNode.classList.add(` 로 고친다(오타)"); return ".parentNode.classList.add("; })
     .replace(/<style\b[^>]*>[\s\S]*?<\/style>\s*/gi, () => { add("원문 <style> 블록 제거", "원문에서 가져온 `<style>…</style>` 블록을 통째로 지운다"); return ""; })
     .replace(/<video\b([^>]*)>([\s\S]*?)<\/video>/gi, (all, attrs, inner) => {
        // 영상 요소는 금지(영상은 일반 https 링크로). 링크 대상은 <source src> → <video src> → 안쪽 <a href> 순으로 찾는다.
        const url = (inner.match(/<source\b[^>]*?\bsrc\s*=\s*"(https:\/\/[^"]+)"/i) || attrs.match(/\bsrc\s*=\s*"(https:\/\/[^"]+)"/i) || inner.match(/<a\b[^>]*?\bhref\s*=\s*"(https:\/\/[^"]+)"/i) || [])[1];
        if (!url) return all;
        const label = lang === "en" ? "Watch the video" : "영상 보기";
        add("<video> 블록 → 링크", `\`<video>…</video>\` 블록을 통째로 지우고 일반 링크 \`[${label}](${url})\` 한 줄로 바꾼다(영상 요소는 허용되지 않음)`);
        return `[${label}](${url})`;
      }));
  return { text: out, changes: [...new Set(changes)], hints: [...new Set(hints)] };
}

export function autofix({ koText, enText, publishedYmd, legacy = false, slug = "", root = ROOT }) {
  const k = autofixOne(koText, { publishedYmd, legacy, slug, root, lang: "ko" }), e = autofixOne(enText, { publishedYmd, legacy, slug, root, lang: "en" });
  return { koText: k.text, enText: e.text, changes: [...new Set([...k.changes, ...e.changes])], hints: [...k.hints.map((h) => `[ko] ${h}`), ...e.hints.map((h) => `[en] ${h}`)] };
}

// CLI: 게시본·PR 챕터를 로컬에서 보정·제안할 때 사용한다(게시 봇은 쓰지 않음).
//   node tools/catblog-sync/autofix.mjs [--legacy] [--write] <slug>...     # 또는 --all (manifest 의 모든 slug). --write 없으면 제안만 출력
if (isMain(import.meta.url)) {
  const argv = process.argv.slice(2), legacy = argv.includes("--legacy"), write = argv.includes("--write");
  const manifest = readJson(join(SYNC_DIR, "incoming", "_manifest.json"), { items: [] });
  const slugs = argv.includes("--all") ? manifest.items.map((i) => i.slug) : argv.filter((a) => !a.startsWith("--"));
  for (const slug of slugs) {
    const kp = findChapter(join(ROOT, "_chapters"), slug), ep = findChapter(join(ROOT, "_chapters_en"), slug);
    if (!kp || !ep) { console.log(`skip ${slug}: 챕터 없음`); continue; }
    const k = readFileSync(kp, "utf8"), e = readFileSync(ep, "utf8");
    const pub = manifest.items.find((i) => i.slug === slug)?.source_published || parseFrontMatter(k)?.fm.source_published;
    const r = autofix({ koText: k, enText: e, publishedYmd: pub, legacy, slug, root: ROOT });
    console.log(`${r.changes.length ? "FIX " : "ok  "} ${slug} ${r.changes.join(", ")}${r.hints.map((h) => `\n   - ${h}`).join("")}`);
    if (write && r.changes.length) { writeFileSync(kp, r.koText); writeFileSync(ep, r.enText); }
  }
}
