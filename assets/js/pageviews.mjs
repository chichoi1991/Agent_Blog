const source = 'https://raw.githubusercontent.com/chichoi1991/chichoi1991.github.io/blog-pageviews/pageviews.json';
const cacheKey = 'chichoi.pageviews.v1';

export function validSnapshot(data) {
  if (!data || typeof data.as_of !== 'string' || !Number.isFinite(Date.parse(data.as_of)) ||
      !data.counts || typeof data.counts !== 'object' || Array.isArray(data.counts) ||
      !Array.isArray(data.ranking) || !data.ranking.length) return false;
  const {counts, ranking} = data;
  if (new Set(ranking).size !== ranking.length || Object.keys(counts).length !== ranking.length) return false;
  return ranking.every((id, i) =>
    typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(id) &&
    Object.hasOwn(counts, id) && Number.isSafeInteger(counts[id]) && counts[id] > 0 &&
    (!i || counts[ranking[i - 1]] >= counts[id]));
}

export function popularPosts(data, docs, lang) {
  const eligible = new Map(docs.filter(d => d.lang === lang && d.space === 'article').map(d => [d.id, d]));
  return data.ranking.filter(id => eligible.has(id)).slice(0, 5).map(id => eligible.get(id));
}

export async function pageviews() {
  let previous;
  try {
    const cached = JSON.parse(localStorage.getItem(cacheKey));
    if (validSnapshot(cached)) previous = cached;
  } catch (error) { console.warn('Pageview cache unavailable', error); }
  try {
    // Respect the CDN's cache lifetime. Reading this file never sends a counting pixel.
    const response = await fetch(source, {credentials: 'omit', referrerPolicy: 'no-referrer',
      redirect: 'error', signal: AbortSignal.timeout(7000)});
    if (!response.ok) throw Error(`Pageview feed returned HTTP ${response.status}`);
    const data = await response.json();
    if (!validSnapshot(data)) throw Error('Invalid pageview feed');
    if (previous && Date.parse(data.as_of) <= Date.parse(previous.as_of)) return previous;
    try { localStorage.setItem(cacheKey, JSON.stringify(data)); }
    catch (error) { console.warn('Could not save pageview cache', error); }
    return data;
  } catch (error) {
    console.warn('Keeping last known pageviews', error);
    return previous;
  }
}
