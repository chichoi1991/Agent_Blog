// tools/catblog-sync/test/mock-upstream.mjs — fetch.test.mjs 가 `node --import` 로 먼저 불러 전역 fetch 를 가짜 업스트림(sitemap.xml·feed.xml)으로 바꾼다(직접 실행 대상 아님).
// 입력: MOCK_UPSTREAM(JSON) = [{ slug, lastmod, published }]
const entries = JSON.parse(process.env.MOCK_UPSTREAM || "[]");
const base = "https://microsoft.github.io/mcscatblog/posts";
const sitemap = `<urlset>${entries.map((e) => `<url><loc>${base}/${e.slug}/</loc><lastmod>${e.lastmod}</lastmod></url>`).join("")}</urlset>`;
const feed = `<feed>${entries.map((e) => `<entry><link rel="alternate" href="${base}/${e.slug}/"/><published>${e.published}</published><updated>${e.lastmod}</updated><title>Title ${e.slug}</title><author><name>someone</name></author></entry>`).join("")}</feed>`;
globalThis.fetch = async (u) => {
  const s = String(u);
  if (s.endsWith("/sitemap.xml")) return new Response(sitemap);
  if (s.endsWith("/feed.xml")) return new Response(feed);
  return new Response("not found", { status: 404 }); // 그 밖의 요청(raw·contents API·포스트 HTML)은 모두 실패 — 이 테스트는 --check 만 쓴다
};
