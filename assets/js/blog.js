import {pairDocuments, search, groupHits, workshopParams} from './search.mjs';

const mast = document.querySelector('.mast');
const lang = document.documentElement.lang;
const page = mast.dataset.page;
const notice = document.querySelector('.language-notice');
const article = document.querySelector('.chapter-body');
const browser = document.querySelector('.browser');
const query = document.querySelector('.query');
const params = new URLSearchParams(location.search);
const headings = () => [...document.querySelectorAll('.chapter-body h2, .chapter-body h3')];

function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function languages() {
  const key = 'chichoi.language';
  const alternate = mast.querySelector('.lang-opt');
  function save(code) {
    try { localStorage.setItem(key, code); }
    catch (error) { console.warn('Language preference unavailable', error); }
  }
  let preferred;
  try { preferred = localStorage.getItem(key); }
  catch (error) { console.warn('Language preference unavailable', error); }
  const suggested = preferred || (navigator.language.startsWith('ko') ? 'ko' : 'en');
  const internal = document.referrer && new URL(document.referrer).origin === location.origin;
  if (!internal && alternate && page === 'home' && preferred === alternate.hreflang &&
      lang === 'ko' && !location.search && !location.hash) {
    location.replace(alternate.href);
    return;
  }
  if (!alternate || (!preferred && lang !== suggested)) notice.hidden = false;
  notice.querySelector('button').onclick = () => { notice.hidden = true; save(lang); };
  mast.querySelector('[data-unavailable]')?.addEventListener('click', () => { notice.hidden = false; });
  for (const option of document.querySelectorAll('[data-language]')) {
    if (option.href) {
      const url = new URL(option.href);
      url.search = location.search;
      url.hash = location.hash;
      const index = headings().findIndex(h => `#${encodeURIComponent(h.id)}` === location.hash);
      if (index !== -1) url.searchParams.set('section', index);
      option.href = url;
    }
    option.addEventListener('click', () => {
      save(option.dataset.language);
      notice.hidden = true;
      if (!option.href) return;
      const url = new URL(option.href);
      url.hash = location.hash;
      if (article) {
        const items = headings();
        const anchored = items.findIndex(h => '#' + encodeURIComponent(h.id) === location.hash);
        const visible = items.findLastIndex(h => h.getBoundingClientRect().top <= mast.offsetHeight + 36);
        const active = visible >= 0 ? visible : anchored;
        url.searchParams.delete('section');
        if (active >= 0) url.searchParams.set('section', active);
      }
      option.href = url;
    });
  }
  if (article && params.has('section')) {
    const target = headings().find(h => '#' + encodeURIComponent(h.id) === location.hash) || headings()[Number(params.get('section'))];
    params.delete('section');
    const url = new URL(location.href);
    url.search = params;
    url.hash = target?.id || '';
    history.replaceState(null, '', url);
    target?.scrollIntoView();
  }
}

if (browser && params.has('origin')) {
  if (page === 'posts' && params.get('origin') === 'cat' && !params.has('topics')) params.set('topics', 'catblog');
  params.delete('origin');
  const url = new URL(location.href);
  url.search = params;
  history.replaceState(null, '', url);
}
languages();
if (article && document.querySelector('.back-to-workshops')) {
  for (const a of document.querySelectorAll('.back-to-workshops, .course-nav a, .chapter-pagination a')) {
    const url = new URL(a.href);
    for (const key of ['products', 'q']) {
      if (params.has(key)) url.searchParams.set(key, params.get(key));
    }
    a.href = url;
  }
}

function selectTab(name) {
  document.querySelectorAll('[data-tab]').forEach(button => button.setAttribute('aria-pressed', button.dataset.tab === name));
  document.querySelectorAll('[data-panel]').forEach(panel => { panel.hidden = panel.dataset.panel !== name; });
}
if (page === 'home') {
  mast.querySelector('[data-home]').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || location.href !== event.currentTarget.href) return;
    event.preventDefault();
    selectTab('topics');
    window.scrollTo({top: 0, behavior: 'instant'});
  });
  if (params.get('tab') === 'products') selectTab('products');
  document.querySelectorAll('[data-tab]').forEach(button => button.onclick = () => {
    selectTab(button.dataset.tab);
    const url = new URL(location.href);
    url.searchParams.set('tab', button.dataset.tab);
    history.replaceState(null, '', url);
    document.querySelectorAll('.lang-opt').forEach(a => { a.search = url.search; });
  });
}

async function rows(url) {
  const response = await fetch(url);
  if (!response.ok) throw Error(`${response.status} ${url}`);
  const data = await response.json();
  if (!Array.isArray(data) || !data.length) throw Error(`Invalid index: ${url}`);
  return data;
}

function reader(docs) {
  const current = docs.find(d => d.id === page);
  const urls = new Map(docs.flatMap(doc => doc.editions.map(d => [d.url.toLowerCase(), doc])));
  for (const link of article.querySelectorAll('a[href]')) {
    if (link.origin !== location.origin) continue;
    const target = urls.get(link.pathname.toLowerCase());
    if (target) link.pathname = target.url;
  }
  const related = document.querySelector('.related');
  const score = doc => Number(Boolean(current.parent) && doc.parent === current.parent) * 4
    + Number(current.category === doc.category) * 2 + doc.products.filter(id => current.products.includes(id)).length
    + doc.topics.filter(id => current.topics.includes(id)).length;
  const candidates = docs.filter(d => d.id !== page && d.lang === lang && d.space === current.space && score(d) > 0)
    .sort((a, b) => score(b) - score(a) || (b.date || '').localeCompare(a.date || ''));
  for (const doc of candidates.slice(0, 3)) {
    const a = element('a', doc.title);
    a.href = doc.url;
    related.append(a);
    related.hidden = false;
  }
}

async function loadBodies(versions, language) {
  await Promise.all([...browser.querySelectorAll('[data-index]')].map(async link => {
    const code = link.dataset.index;
    if (language && language !== code) return;
    const index = new Map((await rows(link.href)).map(row => [row.id, row.body]));
    for (const d of versions.filter(doc => doc.lang === code)) {
      if (typeof index.get(d.id) !== 'string') throw Error(`Missing search text: ${d.id}`);
      d.body = index.get(d.id);
    }
  }));
}

async function training(docs) {
  const labels = JSON.parse(browser.dataset.labels);
  const workshops = docs.filter(d => d.space === 'workshop');
  const groups = groupHits(workshops, workshops, true);
  const products = new Set(groups.flatMap(({main}) => main.products));
  const names = new Map();
  for (const button of browser.querySelectorAll('[data-product]')) {
    const id = button.dataset.product;
    button.hidden = Boolean(id) && !products.has(id);
    if (id && !button.hidden) names.set(id, button.textContent);
  }
  const state = workshopParams(params, names);
  const selected = state.get('products') || '';
  const term = query.elements.q;
  term.value = state.get('q') || '';
  const url = new URL(location.href);
  url.search = state;
  history.replaceState(null, '', url);
  for (const link of document.querySelectorAll('.lang-opt')) link.search = url.search;
  for (const button of browser.querySelectorAll('[data-product]')) {
    if (button.dataset.product === selected) button.setAttribute('aria-current', 'page');
    const target = new URL(button.href);
    if (term.value) target.searchParams.set('q', term.value);
    button.href = target;
  }
  query.onsubmit = event => {
    event.preventDefault();
    state.set('q', term.value);
    location.search = workshopParams(state, names);
  };
  let visible = groups.filter(({main}) => !selected || main.products.includes(selected));
  if (term.value) {
    await loadBodies(workshops.flatMap(d => d.editions));
    names.set('guide', labels.guide);
    const matches = search(workshops, new URLSearchParams({q:term.value}), 'workshops', names);
    const ids = new Set(matches.map(d => d.id));
    visible = visible.filter(({main, steps}) => [main, ...steps].some(d => ids.has(d.id)));
  }
  const status = browser.querySelector('.status');
  if (!visible.length) { status.textContent = labels.empty; return; }
  status.hidden = true;
  visible.sort((a, b) => (a.main.rank ?? Infinity) - (b.main.rank ?? Infinity)
    || a.main.order - b.main.order || a.main.id.localeCompare(b.main.id));
  for (const {main, steps} of visible) {
    const section = browser.querySelector(steps.length ? '.courses' : '.labs');
    const link = element('a', null, 'training-item');
    const url = new URL(main.url, location.origin);
    url.search = state;
    link.href = url;
    link.lang = main.lang;
    const header = element('div', null, 'training-title');
    header.append(element('h3', main.category === 'guide' ? labels.guide : main.title));
    const tags = element('div', null, 'product-tags');
    for (const id of main.products) {
      if (names.has(id)) tags.append(element('span', names.get(id)));
    }
    if (tags.childElementCount) header.append(tags);
    link.append(header);
    if (main.desc) link.append(element('p', main.category === 'guide' ? labels.guide_intro : main.desc));
    section.querySelector('.training-list').append(link);
    section.hidden = false;
  }
}

async function browse(docs) {
  const labels = JSON.parse(browser.dataset.labels);
  const names = new Map(Object.entries(JSON.parse(browser.dataset.categories)));
  const form = browser.querySelector('.controls');
  const controls = form.elements;
  const results = browser.querySelector('#search-results');
  const status = browser.querySelector('.status');
  const more = browser.querySelector('.more');
  const term = query.elements.q;
  const versions = docs.flatMap(d => d.editions);
  for (const tag of [...new Set(versions.flatMap(d => d.tags))].sort()) controls.tag.add(new Option(tag, tag));
  for (const input of form.querySelectorAll('input[type=checkbox]')) {
    input.checked = params.getAll(input.name).includes(input.value);
    names.set(input.value, input.parentElement.textContent);
  }
  for (const field of form.querySelectorAll('select, input[type=date]')) {
    if (params.has(field.name)) field.value = params.get(field.name);
  }
  term.value = params.get('q') || '';
  if (!params.has('sort') && term.value) controls.sort.value = 'relevance';
  if (controls.space && !params.has('space') && !term.value && !params.getAll('topics').includes('workshop')) controls.space.value = 'article';
  const selected = [...form.querySelectorAll('input:checked')];
  if (selected.length) form.querySelector('summary').append(` · ${selected.map(i => i.parentElement.textContent).join(' · ')}`);
  const topics = selected.filter(input => input.name === 'topics');
  const facet = topics.length === 1 ? topics[0] : selected.length === 1 ? selected[0] : null;
  const heading = browser.querySelector('h1');
  if (page === 'posts' && facet?.dataset.description) {
    heading.textContent = facet.parentElement.textContent;
    heading.after(element('p', facet.dataset.description));
  } else if (page === 'posts' && term.value) heading.textContent = labels.search;
  document.title = `${heading.textContent} | ${mast.querySelector('.brand').textContent}`;
  function submit(event) {
    event.preventDefault();
    const next = new URLSearchParams(new FormData(form));
    for (const [key, value] of [...next]) if (!value) next.delete(key);
    if (term.value.trim()) next.set('q', term.value.trim());
    if (event.target === query && !params.get('q') && term.value.trim()) {
      if (!params.has('sort')) next.set('sort', 'relevance');
      if (page === 'posts' && !params.has('space')) next.set('space', 'all');
    }
    if (event.target.value === 'workshop' && event.target.checked) next.set('space', 'all');
    location.search = next;
  }
  form.onchange = query.onsubmit = submit;
  if (term.value.trim()) await loadBodies(versions, params.get('language'));
  const hits = search(docs, params, page, names);
  const groups = groupHits(hits, docs, false);
  status.textContent = groups.length ? `${labels.count} · ${groups.length}` : page === 'column' && !params.size ? labels.no_column : labels.empty;
  function result(doc) {
    const a = element('a', null, 'result');
    a.href = doc.url;
    if (doc.image) {
      const img = element('img', null, 'story-image');
      img.alt = '';
      img.loading = 'lazy';
      img.src = doc.image;
      img.addEventListener('error', () => img.remove());
      a.append(img);
    }
    const text = [labels[doc.space], ...doc.products.map(id => names.get(id)), ...doc.topics.map(id => names.get(id)),
      labels.origins[doc.origin], doc.author, doc.date, doc.lang.toUpperCase()];
    if (doc.lang !== lang && !controls.language.value) text.push(labels.fallback);
    const title = element('h2', doc.title);
    title.lang = doc.lang;
    a.append(element('div', text.filter(Boolean).join(' · ')), title);
    if (doc.match) {
      const {before, term, after, lang} = doc.match;
      const context = element('p', before);
      context.lang = lang;
      context.append(element('mark', term), after);
      a.append(context);
    } else if (doc.desc) a.append(element('p', doc.desc));
    if (doc.tags.length) a.append(element('div', doc.tags.map(tag => '#' + tag).join('  ')));
    return a;
  }
  let offset = 0;
  more.onclick = () => {
    for (const {main} of groups.slice(offset, offset + 20)) results.append(result(main));
    offset += 20;
    more.hidden = offset >= groups.length;
  };
  more.onclick();
}

async function updateViews(panel, counter) {
  const {pageviews, popularPosts} = await import('./pageviews.mjs');
  const data = await pageviews();
  if (!data) return;
  const stamp = data.as_of.length === 10 ? data.as_of : new Date(data.as_of).toISOString().slice(0, 16).replace('T', ' ');
  const asOf = `${(panel || counter).dataset.asOf} ${stamp} UTC`;
  if (counter) {
    const count = data.counts[page];
    counter.hidden = !Number.isSafeInteger(count);
    if (!counter.hidden) counter.textContent = `${counter.dataset.views} ${count.toLocaleString(lang)} · ${asOf}`;
    return;
  }
  const docs = await rows(mast.dataset.catalog);
  const posts = popularPosts(data, docs, lang);
  if (!posts.length) return;
  const links = posts.map((doc, index) => {
    const link = element('a');
    link.href = doc.url;
    link.append(element('b', index + 1), element('span', doc.title));
    return link;
  });
  panel.replaceChildren(panel.querySelector('h2'), ...links, element('p', asOf));
}

const panel = document.querySelector('.popular');
const counter = document.querySelector('.view-count');
if (panel || counter) {
  updateViews(panel, counter).catch(error => console.warn('Keeping server-rendered pageviews', error));
}

if (browser || article) {
  try {
    const docs = pairDocuments(await rows(mast.dataset.catalog), lang);
    if (browser && page === 'workshops') await training(docs);
    else if (browser) await browse(docs);
    else reader(docs);
  } catch (error) {
    console.error(error);
    if (browser) browser.querySelector('.status').textContent = JSON.parse(browser.dataset.labels).error;
  }
}
