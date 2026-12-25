import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {pairDocuments, relatedPosts, search, groupHits, workshopParams} from '../../assets/js/search.mjs';
import {snapshot} from './pageviews.mjs';
import {popularPosts, validSnapshot} from '../../assets/js/pageviews.mjs';

const post = {lang:'ko', id:'hooks', url:'/ko/a/', title:'기능 소개', tags:['테스트'], topics:['features','tips'],
  products:['studio'], origin:'author', body:'에이전트 실행', date:'2026-09-01', space:'article'};
const english = {...post, lang:'en', title:'Hooks', url:'/en/b/', tags:['events'], body:'Before a request is sent'};
const original = {...post, id:'essay', url:'/ko/c/', origin:'author', tags:[], topics:['column'],
  products:[], author:'chichoi', body:'Hooks', date:'2026-10-01'};
const docs = pairDocuments([post, english, original], 'ko');
const find = (q, page='posts') => search(docs, new URLSearchParams(q), page, new Map());

test('legacy links move once on the same origin, preserving language, query and fragment', () => {
  const script = readFileSync(new URL('../../assets/js/legacy-redirect.js', import.meta.url), 'utf8');
  const origin = 'https://chichoi1991.github.io';
  const redirects = path => {
    const targets = [];
    runInNewContext(script, {URL, location:{href:origin + path, replace:href => targets.push(href)}});
    return targets;
  };
  for (const path of ['/', '/chapters/example/#한글', '/en/posts/?q=A%2BB&lang=en#results', '/en/workshops/?products=studio']) {
    assert.deepEqual(redirects('/Agent_Blog' + path), [new URL(path, origin).href]);
    assert.deepEqual(redirects(path), []);
  }
  for (const path of ['/404.html', '/agent_blog/en/', '/Agent_Blog2/', '/x/Agent_Blog/', '/Agent_Blog//other.example',
    '/Agent_Blog/\\other.example', '/Agent_Blog/a//b', '/Agent_Blog/%2fother.example', '/Agent_Blog/%5Cfoo',
    '/Agent_Blog/%', '/Agent_Blog/Agent_Blog/', '/Agent_Blog/%41gent_Blog/en/']) {
    assert.deepEqual(redirects(path), [], path);
  }
});

test('related posts prioritize shared tags and products, exclude other languages, spaces and duplicates', () => {
  const current = {...post, tags:['Power BI']};
  const match = {...original, title:'리포트', tags:['power bi'], products:['studio']};
  const topic = {...original, id:'topic', url:'/topic', title:'활용법', topics:['tips']};
  const other = {...topic, id:'other', url:'/other', title:'기타', topics:[]};
  const rows = [current, match, topic, other, {...match, id:'alias'}, {...match, url:'/alias'},
    {...current, id:'lab', space:'workshop', url:'/lab'}, {...current, id:'other-lang', lang:'en', url:'/en'}];
  assert.deepEqual(relatedPosts(rows,current).map(r => r.doc.id), ['essay','topic']);
});

test('title specificity separates otherwise similar posts; fallback is newest in the same language', () => {
  const current = {...post, title:'Copilot OAuth'};
  const rows = ['OAuth 설정','Copilot','Copilot','Copilot'].map((title,i) => ({
    ...post, title, id:String(i), url:`/${i}`, date:`2026-01-0${i+1}`}));
  assert.deepEqual(relatedPosts([current,...rows],current).map(r => r.doc.id), ['0','3','2']);
  const fallback = relatedPosts(rows, {...original, title:'칼럼'});
  assert.deepEqual(fallback.map(r => r.doc.id), ['3','2','1']);
  assert.equal(fallback[0].score, 0);
  assert.deepEqual(relatedPosts([current,english],current), []);
});

test('workshops retain only a query and one available product, never hidden article filters', () => {
  const available = new Set(['studio', 'azure']);
  const filters = new URLSearchParams('q=Recruit&origin=author&language=en&tag=test&sort=newest&products=studio&products=azure');
  assert.equal(workshopParams(filters, available).toString(), 'q=Recruit&products=studio');
  filters.set('products', 'hidden');
  assert.equal(workshopParams(filters, available).toString(), 'q=Recruit');
});

test('OR within a facet, AND between facets, one URL per ID', () => {
  assert.deepEqual(find('topics=tips&topics=features&products=azure&products=studio').map(d => d.id), ['hooks']);
  assert.equal(find('topics=tips&products=azure').length, 0);
  assert.equal(find('topics=tips&origin=cat').length, 1);
  assert.equal(find('q=events&language=en')[0].url, '/en/b/');
  assert.equal(find('q=events&language=ko').length, 0);
  assert.equal(find('q=events')[0].url, post.url);
  assert.equal(find('q=실행')[0].match.before, '에이전트 ');
  assert.equal(find('q=request')[0].match.lang, 'en');
  assert.throws(() => pairDocuments([post, post], 'ko'), /Duplicate/);
});

test('title outranks body unless sorting by date; columns require the author but no product', () => {
  assert.deepEqual(find('q=hooks').map(d => d.id), ['hooks', 'essay']);
  assert.deepEqual(find('q=hooks&sort=newest').map(d => d.id), ['essay', 'hooks']);
  assert.deepEqual(find('', 'column').map(d => d.id), ['essay']);
  assert.equal(find('from=2026-10-02').length, 0);
});

test('workshop steps are ordered and grouped, standalone labs remain separate, matching step wins', () => {
  const base = {...post, parent:'a', space:'workshop', topics:['workshop']};
  const labs = pairDocuments([{...base, id:'a', landing:true}, {...base, id:'two', order:2, title:'MCP'},
    {...base, id:'one', order:1}, {...base, id:'lab', category:'academy-labs'}], 'ko');
  const results = (query, page) => search(labs, new URLSearchParams(query), page, new Map());
  assert.equal(results('', 'posts').length, 0);
  const groups = groupHits(results('', 'workshops'), labs, true);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.find(g => g.main.id === 'a').steps.map(d => d.id), ['one', 'two']);
  assert.equal(groupHits(results('q=MCP', 'posts'), labs, false)[0].main.id, 'two');
});

test('the practical guide opens at chapter zero and keeps all nine lessons in a single course', () => {
  const guide = Array.from({length:9}, (_, order) => ({...post, id:`ch${order}`, parent:'studio-guide',
    order, space:'workshop', topics:['workshop'], category:'guide'})).reverse();
  const [course, extra] = groupHits(guide, guide, true);
  assert.equal(extra, undefined);
  assert.equal(course.main.id, 'ch0');
  assert.deepEqual(course.steps.map(d => d.order), [0,1,2,3,4,5,6,7,8]);
  assert.equal(groupHits([{...guide[0],score:1}], guide, false)[0].main.id, 'ch8');
});

test('pageviews merge editions across pages, never add a previous snapshot or count events', async () => {
  const previous = {as_of: '2026-10-01', counts: {one: 2}};
  const read = async excluded => {
    if (!excluded.length) return {more: true, hits: [
      {path_id: 1, path: '/blog/ko/one', count: 5},
      {path_id: 2, path: '/blog/en/two', count: 7},
    ]};
    assert.deepEqual(excluded, [1, 2]);
    return {more: false, hits: [
      {path_id: 3, path: '/blog/en/one', count: 4},
      {path_id: 4, path: '/blog/en/one', event: true, count: 50},
      {path_id: 5, path: '/', count: 100},
    ]};
  };
  assert.deepEqual(await snapshot(read, previous, '2026-10-02', new Set(['one', 'two'])),
    {as_of:'2026-10-02', counts:{one:9, two:7}, ranking:['one','two']});
});

test('ranking retains candidates beyond the top five so excluded labs cannot displace eligible posts', async () => {
  const hits = ['lab','one','two','three','four','five','six','empty'].map((id, i) => ({
    path_id:i + 1, path:`/blog/ko/${id}`, count:7 - i,
  }));
  const ids = new Set(['lab','one','two','three','four','five','six','empty']);
  hits.push({path_id:9, path:'/blog/ko/unpublished', count:100});
  const data = await snapshot(async () => ({hits, more:false}), {counts:{}}, '2026-12-23T14:17:00.000Z', ids);
  assert(validSnapshot(data));
  assert.deepEqual(data.ranking, ['lab','one','two','three','four','five','six']);
  assert.equal(data.counts.six, 1);
  const editions = [...ids].map(id => ({id, space:id === 'lab' ? 'workshop' : 'article', lang:'ko'}));
  editions.push({...editions[2], lang:'en'});
  assert.deepEqual(popularPosts(data, editions, 'ko').map(d => d.id), ['one','two','three','four','five']);
  assert.deepEqual(popularPosts(data, editions, 'en').map(d => d.id), ['two']);
  assert(!validSnapshot({...data, ranking:['two']}));
  assert(!validSnapshot({...data, ranking:[...data.ranking].reverse()}));
  assert(!validSnapshot({...data, counts:{...data.counts, two:-1}}));
});

test('pageview import rejects partial pages, regressions and repeated IDs without mutating the last snapshot', async () => {
  const previous = {counts:{one:9}};
  const hit = {path_id:1, path:'/blog/ko/one', count:8};
  for (const page of [{hits:[]}, {more:true,hits:[]}, {more:false,hits:[hit]}, {more:false,hits:[hit,hit]}]) {
    await assert.rejects(snapshot(async () => page, previous, '2026-10-02', new Set(['one'])));
  }
  assert.deepEqual(previous, {counts:{one:9}});
});

test('an empty first report creates no ranking, and stale or overflowing reports fail closed', async () => {
  const empty = {as_of:null, counts:{}};
  const report = (...hits) => async () => ({hits, more:false});
  const ids = new Set(['post']);
  assert.deepEqual(await snapshot(report(), empty, '2026-12-23', ids), empty);
  const ko = {path_id:1, path:'/blog/ko/post', count:Number.MAX_SAFE_INTEGER};
  const en = {path_id:2, path:'/blog/en/post', count:1};
  await assert.rejects(snapshot(report(ko, en), empty, '2026-12-23', ids), /Invalid pageview total/);
  await assert.rejects(snapshot(report(en), {as_of:'2026-12-23', counts:{post:1}}, '2026-12-22', ids), /Older snapshot/);
});
