const fold = text => (text || '').normalize('NFC').toLowerCase();
const newest = (a, b) => (b.date || '').localeCompare(a.date || '') || a.id.localeCompare(b.id);

const commonWords = new Set(['the', 'and', 'of', 'to', 'in', 'on', 'an', 'is', 'with', 'for', 'your', 'how', 'from', 'using', '하는', '위한', '방법']);
const titleTerms = doc => new Set((fold(doc.title).match(/[\p{L}][\p{L}\p{N}]+/gu) || []).filter(term => !commonWords.has(term)));

export function relatedPosts(docs, current) {
  const ids = new Set([current.id]);
  const urls = new Set([current.url]);
  const pool = docs.filter(d => {
    if (d.lang !== current.lang || d.space !== current.space || (d.landing && d.category === 'academy-labs') ||
        ids.has(d.id) || urls.has(d.url)) return false;
    ids.add(d.id);
    urls.add(d.url);
    return true;
  });
  const terms = titleTerms(current);
  const frequency = new Map();
  const candidates = pool.map(doc => {
    const common = [...titleTerms(doc)].filter(term => terms.has(term));
    for (const term of common) frequency.set(term, (frequency.get(term) || 0) + 1);
    return {doc, common};
  });
  // Common title words offer little evidence; rare product and feature names carry more weight.
  const tags = new Set(current.tags.map(fold));
  for (const item of candidates) {
    const {doc, common} = item;
    const sameCourse = current.parent && current.category !== 'academy-labs' && current.parent === doc.parent;
    const titleScore = common.reduce((sum, term) => sum + Math.log2(pool.length / frequency.get(term)), 0);
    item.score = (sameCourse ? 10 : 0) + Math.min(6, titleScore)
      + 5 * doc.tags.filter(tag => tags.has(fold(tag))).length
      + 3 * doc.products.filter(id => current.products.includes(id)).length
      + 2 * doc.topics.filter(id => id !== 'workshop' && current.topics.includes(id)).length
      + Number(Boolean(current.category) && doc.category === current.category);
  }
  candidates.sort((a, b) => b.score - a.score || newest(a.doc, b.doc));
  return candidates.slice(0, 3).filter(item => item.score > 0 || candidates[0].score === 0);
}

export function workshopParams(input, available) {
  const result = new URLSearchParams();
  const q = input.get('q')?.trim();
  const product = input.get('products');
  if (q) result.set('q', q);
  if (product && available.has(product)) result.set('products', product);
  return result;
}

export function pairDocuments(rows, lang) {
  const pairs = new Map();
  for (const row of rows) {
    if (!row.id || !row.url || !row.title || !['ko', 'en'].includes(row.lang)) throw Error('Invalid catalog row');
    const pair = pairs.get(row.id) || {};
    if (pair[row.lang]) throw Error(`Duplicate ${row.lang} ID: ${row.id}`);
    pair[row.lang] = row;
    pairs.set(row.id, pair);
  }
  return [...pairs.values()].map(pair => ({
    ...(pair[lang] || pair.ko || pair.en),
    editions: Object.values(pair),
  }));
}

export function search(docs, params, page, labels) {
  const terms = [...new Set(fold(params.get('q')).trim().split(/\s+/).filter(Boolean))];
  const space = page === 'workshops' ? 'workshop' : page === 'column' ? 'article'
    : params.get('space') || (terms.length || params.getAll('topics').includes('workshop') ? 'all' : 'article');
  const language = params.get('language');
  const tag = params.get('tag');
  const start = params.get('from'), end = params.get('to');
  const axes = ['topics', 'products'].map(axis => [axis, params.getAll(axis)]);
  const hits = [];
  for (const doc of docs) {
    if (space !== 'all' && doc.space !== space) continue;
    if (page === 'column' && !(doc.origin === 'author' && doc.author === 'chichoi' && doc.topics.includes('column'))) continue;
    if (axes.some(([axis, values]) => values.length && !values.some(v => doc[axis].includes(v)))) continue;
    if ((start && (!doc.date || doc.date < start)) || (end && (!doc.date || doc.date > end))) continue;
    const versions = doc.editions.filter(d => (!language || d.lang === language) && (!tag || d.tags.includes(tag)));
    if (!versions.length) continue;
    const target = language ? versions[0] : doc;
    const fields = [];
    for (const d of versions) {
      fields.push([10, d.title, d.lang], [8, d.short, d.lang], [7, d.tags.join(' '), d.lang],
        [5, d.desc, d.lang], [1, d.body, d.lang]);
    }
    fields.push([6, [doc.category, ...doc.products, ...doc.topics].map(id => labels.get(id)).join(' '), doc.lang]);
    fields.sort((a, b) => b[0] - a[0]);
    let score = 0, match;
    for (const term of terms) {
      const field = fields.find(([, text]) => fold(text).includes(term));
      if (!field) { score = -1; break; }
      score += field[0];
      if (!match || field[0] < match.weight) {
        const [weight, text, lang] = field;
        const pos = fold(text).indexOf(term);
        match = {weight, lang, before: (pos > 56 ? '…' : '') + text.slice(Math.max(0, pos - 56), pos),
          term: text.slice(pos, pos + term.length), after: text.slice(pos + term.length, pos + term.length + 98)
            + (text.length > pos + term.length + 98 ? '…' : '')};
      }
    }
    if (score >= 0) hits.push({...target, score, match});
  }
  return hits.sort((a, b) => params.get('sort') === 'newest' ? newest(a, b) : b.score - a.score || newest(a, b));
}

// A course and its steps share one result. Independent labs remain individually addressable.
export function groupHits(hits, docs, expanded) {
  const groups = new Map();
  const parents = new Map(docs.filter(d => d.landing).map(d => [d.parent, d]));
  // The guide starts at chapter 0, which is also a lesson, not a separate landing.
  const guide = docs.find(d => d.category === 'guide' && d.order === 0 && d.parent);
  if (guide) parents.set(guide.parent, guide);
  for (const hit of hits) {
    if (hit.category === 'academy-labs' && hit.landing) continue;
    const parent = hit.category !== 'academy-labs' && hit.parent && parents.get(hit.parent);
    const key = parent ? parent.id : hit.id;
    if (!groups.has(key)) groups.set(key, {main: expanded && parent ? parent : hit, steps: []});
    const group = groups.get(key);
    if (parent && !hit.landing) group.steps.push(hit);
    if (parent && parent.id === hit.id && !group.main.score && !hit.score) group.main = hit;
  }
  for (const group of groups.values()) group.steps.sort((a, b) => a.order - b.order);
  return [...groups.values()];
}
