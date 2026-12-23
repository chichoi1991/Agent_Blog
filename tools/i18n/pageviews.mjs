import {readFile, rename, writeFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';

// The same content ID has one path per language regardless of its public slug.
export async function snapshot(getPage, previous, asOf, publishedIds) {
  const seen = new Set();
  const counts = new Map();
  for (;;) {
    const {hits, more, error, errors} = await getPage([...seen]);
    if (error || errors || !Array.isArray(hits) || typeof more !== 'boolean' || (more && !hits.length)) {
      throw Error('Incomplete GoatCounter result');
    }
    for (const hit of hits) {
      if (!Number.isSafeInteger(hit.path_id) || seen.has(hit.path_id) || typeof hit.path !== 'string' ||
          !Number.isSafeInteger(hit.count) || hit.count < 0) throw Error('Invalid or repeated GoatCounter row');
      seen.add(hit.path_id);
      const id = /^\/blog\/(?:ko|en)\/([A-Za-z0-9][A-Za-z0-9_.-]*)\/?$/.exec(hit.path)?.[1];
      if (!hit.event && id && hit.count && publishedIds.has(id)) {
        const total = (counts.get(id) || 0) + hit.count;
        if (!Number.isSafeInteger(total)) throw Error(`Invalid pageview total for ${id}`);
        counts.set(id, total);
      }
    }
    if (!more) break;
  }
  for (const [id, count] of Object.entries(previous.counts)) {
    if (publishedIds.has(id) && !(counts.get(id) >= count)) throw Error(`Incomplete cumulative views for ${id}; keeping previous data`);
  }
  if (!counts.size) return previous;
  if (previous.as_of && asOf < previous.as_of) throw Error('Older snapshot; keeping previous data');
  const ranking = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a) || a.localeCompare(b));
  return {as_of: asOf, counts: Object.fromEntries(ranking.map(id => [id, counts.get(id)])), ranking};
}

async function refresh() {
  const {GOATCOUNTER_TOKEN: token, GITHUB_ACTIONS: actions} = process.env;
  const config = await readFile('_config.yml', 'utf8');
  const code = config.match(/^goatcounter_code: *"([a-z0-9-]+)" *\r?$/m)?.[1];
  if (!code) throw Error('Set goatcounter_code in _config.yml before enabling the job');
  if (actions !== 'true' || !token) throw Error('Requires the GoatCounter stats secret in GitHub Actions');
  const file = '.pageviews/pageviews.json';
  const previous = JSON.parse(await readFile(file, 'utf8'));
  // Never publish arbitrary paths sent to the counting endpoint.
  const catalog = await fetch('https://chichoi1991.github.io/Agent_Blog/catalog.json', {
    redirect: 'error', signal: AbortSignal.timeout(30000),
  });
  if (!catalog.ok) throw Error(`Published catalog returned HTTP ${catalog.status}`);
  const docs = await catalog.json();
  if (!Array.isArray(docs) || !docs.length || docs.some(doc => !doc.id || !doc.url || !['ko', 'en'].includes(doc.lang))) {
    throw Error('Invalid published catalog; keeping previous data');
  }
  const publishedIds = new Set(docs.map(doc => doc.id));
  const result = await snapshot(async excluded => {
    if (excluded.length) await delay(350);
    const url = new URL(`https://${code}.goatcounter.com/api/v0/stats/hits`);
    // Use the API's current end time so a first refresh includes the partial hour.
    url.search = new URLSearchParams({start: '2026-01-01T00:00:00Z', limit: '100'});
    if (excluded.length) url.searchParams.set('exclude_paths', excluded.join(','));
    const response = await fetch(url, {redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: {'Content-Type': 'application/json', Authorization: `Bearer ${token}`}});
    if (!response.ok) throw Error(`GoatCounter returned HTTP ${response.status}`);
    return response.json();
  }, previous, new Date().toISOString(), publishedIds);
  if (result === previous) {
    console.log('No article pageviews reported yet; retained the previous snapshot.');
    return;
  }
  console.log(`GoatCounter: ${result.ranking.length} article IDs as of ${result.as_of}`);
  await writeFile(`${file}.tmp`, JSON.stringify(result, null, 2) + '\n');
  await rename(`${file}.tmp`, file);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await refresh();
