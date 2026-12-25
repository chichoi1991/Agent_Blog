// One verified PR merge per invocation. A chapter may already exist from an older translation.
import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync, unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual, parseArgs} from 'node:util';

const incoming = 'tools/academy-sync/incoming';
const manifestPath = `${incoming}/_manifest.json`;
const statePath = 'tools/academy-sync/state.json';
const shaPattern = /^[0-9a-f]{40}$/;

function matchesSource(text, item, lang) {
  const header = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1];
  if (!header) return false;
  const fields = new Map();
  for (const line of header.split(/\r?\n/)) {
    const match = line.match(/^(\w+):\s*(.*)$/);
    if (!match) continue;
    if (fields.has(match[1])) return false;
    fields.set(match[1], match[2].trim().replace(/^(["'])(.*)\1$/, '$2'));
  }
  return (fields.get('lang') ?? 'ko') === lang && fields.get('source_sha') === item.sha &&
    fields.get('source_url') === item.source_url && fields.get('parent') === item.parent &&
    fields.get('category') === item.category && fields.get('order') === String(item.order) &&
    fields.get('is_parent') !== 'true';
}

export function reconcile(root, pr, merge, {dryRun = false} = {}) {
  if (!shaPattern.test(merge) || !pr.merged || pr.merge_commit_sha !== merge ||
      pr.base.ref !== 'master' || pr.base.repo.full_name !== pr.head.repo?.full_name) {
    throw Error('Expected the exact merged SHA of a same-repository PR into master');
  }
  const git = (...args) => execFileSync('git', args, {cwd:root, encoding:'utf8'}).trimEnd();
  const head = git('rev-parse', 'HEAD');
  const clean = () => {
    if (git('rev-parse', 'HEAD') !== head || git('status', '--porcelain', '--', incoming, statePath, '_chapters', '_chapters_en')) {
      throw Error('Checkout changed; refusing to overwrite concurrent work');
    }
  };
  clean();
  if (head !== git('rev-parse', 'origin/master') || !git('rev-list', '--first-parent', head).split('\n').includes(merge)) {
    throw Error('Merge is not on the checked-out origin/master first-parent history');
  }
  const before = `${merge}^1`;
  const changed = new Set(git('diff', '--name-only', '--no-renames', before, merge).split('\n'));
  if ([...changed].some(path => !/^_chapters(?:_en)?\/academy-[\w.-]+\.md$/.test(path))) {
    throw Error('Not an Academy-only translation merge');
  }
  const read = file => JSON.parse(readFileSync(join(root, file), 'utf8'));
  const manifest = read(manifestPath);
  const state = read(statePath);
  const original = JSON.parse(git('show', `${before}:${manifestPath}`));
  const prior = JSON.parse(git('show', `${before}:${statePath}`));
  const tree = ref => new Map(git('ls-tree', '-r', ref, '--', incoming, '_chapters', '_chapters_en')
    .split('\n').map(line => line.match(/^100644 blob ([a-f0-9]+)\t(.+)$/)).filter(Boolean)
    .map(([, sha, path]) => [path, sha]));
  const merged = tree(merge);
  const current = tree(head);
  const finalized = [];
  for (const item of manifest.items) {
    const {slug, src_path: source, sha} = item;
    if (!/^[\w-]+$/.test(slug) || !shaPattern.test(sha) || source?.replaceAll('/', '-') !== slug ||
        item.status !== 'pending-translation') continue;
    const paths = [`_chapters/academy-${slug}.md`, `_chapters_en/academy-${slug}.md`];
    if (!paths.every(path => changed.has(path))) continue;
    const duplicates = entry => entry.slug === slug || entry.src_path === source;
    const staged = original.items.filter(duplicates);
    const raw = `${incoming}/${slug}.md`;
    if (staged.length !== 1 || manifest.items.filter(duplicates).length !== 1 ||
        !isDeepStrictEqual(staged[0], item) || prior.processed[source] !== state.processed[source] ||
        merged.get(raw) !== sha || current.get(raw) !== sha) continue;
    if (!paths.every((path, index) => merged.has(path) && current.get(path) === merged.get(path) &&
        matchesSource(git('show', `${merge}:${path}`), item, index === 0 ? 'ko' : 'en'))) continue;
    finalized.push(item);
  }
  if (!dryRun && finalized.length) {
    clean();
    for (const item of finalized) state.processed[item.src_path] = item.sha;
    manifest.items = manifest.items.filter(item => !finalized.includes(item));
    for (const [file, data] of [[statePath, state], [manifestPath, manifest]]) {
      writeFileSync(join(root, file), JSON.stringify(data, null, 2) + '\n');
    }
    for (const item of finalized) unlinkSync(join(root, incoming, `${item.slug}.md`));
  }
  return finalized.map(item => item.slug);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {values} = parseArgs({options:{pr:{type:'string'}, 'merge-sha':{type:'string'}, 'dry-run':{type:'boolean'}}});
  const merge = values['merge-sha'];
  if (!/^[1-9]\d*$/.test(values.pr) || !shaPattern.test(merge)) {
    throw Error('Usage: node tools/academy-sync/reconcile.mjs --pr NUMBER --merge-sha SHA [--dry-run]');
  }
  const repo = process.env.GITHUB_REPOSITORY || 'chichoi1991/chichoi1991.github.io';
  const pr = JSON.parse(execFileSync('gh', ['api', `repos/${repo}/pulls/${values.pr}`], {encoding:'utf8'}));
  if (pr.base.repo.full_name !== repo || pr.number !== Number(values.pr)) throw Error('Unexpected PR identity');
  const done = reconcile(process.cwd(), pr, merge, {dryRun:values['dry-run']});
  console.log(`PR #${values.pr} ${merge} ${values['dry-run'] ? 'dry-run' : 'reconcile'}: ${done.length} [${done.join(', ')}]`);
}
