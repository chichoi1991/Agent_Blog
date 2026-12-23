import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {reconcile} from '../reconcile.mjs';

const incoming = 'tools/academy-sync/incoming';
const manifest = `${incoming}/_manifest.json`;
const state = 'tools/academy-sync/state.json';
const pathFor = (slug, en = false) => `${en ? '_chapters_en' : '_chapters'}/academy-${slug}.md`;

function fixture(t, mode = '') {
  const root = mkdtempSync(join(tmpdir(), 'academy-merge-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const git = (...args) => execFileSync('git', ['-c','user.name=Fixture','-c','user.email=fixture@example.org',
    '-c','core.autocrlf=false',...args], {cwd:root, encoding:'utf8'}).trim();
  const put = (file, value) => writeFileSync(join(root, file), typeof value === 'string' ? value : JSON.stringify(value));
  const read = file => JSON.parse(readFileSync(join(root, file), 'utf8'));
  const commit = () => {
    git('add', '.');
    git('commit', '-qm', 'fixture');
    git('update-ref', 'refs/remotes/origin/master', 'HEAD');
    return git('rev-parse', 'HEAD');
  };
  git('init', '-q', '-b', 'master');
  for (const dir of [incoming, '_chapters', '_chapters_en']) mkdirSync(join(root, dir), {recursive:true});
  const items = Array.from({length:15}, (_, i) => {
    const slug = `recruit-${i}`;
    const raw = `${incoming}/${slug}.md`;
    put(raw, `Source ${i}\n`);
    for (const en of [true,false]) put(pathFor(slug,en), 'old translation');
    return {slug, src_path:`recruit/${i}`, sha:git('hash-object',raw), order:i, category:'academy-courses',
      source_url:`https://example.org/${i}/`, parent:'arecruit', status:'pending-translation'};
  });
  put(manifest,{items});
  put(state,{processed:{'recruit/0':'previous'}});
  commit();
  const item = items[0];
  for (const en of [false,true]) {
    if (en && mode === 'one') continue;
    const sha = en && mode === 'mismatch' ? items[1].sha : item.sha;
    put(pathFor(item.slug,en),`---\nlang: ${en?'en':'ko'}\nsource_sha: "${sha}"\nsource_url: "${item.source_url}"\nparent: arecruit\norder: 0\ncategory: academy-courses\n---\nNew text\n`);
  }
  const merge = commit();
  const repo = {full_name:'org/blog'};
  const pr = {merged:true,merge_commit_sha:merge,base:{ref:'master',repo},head:{repo}};
  const run = (flags = {}) => reconcile(root,pr,merge,flags);
  return {root, git, put, read, commit, items, pr, run};
}

test('fifteen existing pairs do not authorize a batch; only the verified changed pair is finalized once', t => {
  const {root,read,run,commit,items,git} = fixture(t);
  assert.deepEqual(run({dryRun:true}), ['recruit-0']);
  assert.equal(git('status','--porcelain'),'');
  assert.deepEqual(run(), ['recruit-0']);
  assert.deepEqual(read(manifest).items,items.slice(1));
  assert.deepEqual(read(state).processed,{'recruit/0':items[0].sha});
  assert(!existsSync(join(root,incoming,'recruit-0.md')));
  assert(existsSync(join(root,incoming,'recruit-1.md')));
  commit();
  assert.deepEqual(run(),[]);
});

test('unmerged, wrong SHA, wrong branch and dirty checkouts cannot finalize', t => {
  const {pr,run,put,items} = fixture(t);
  pr.merged = false;
  assert.throws(run,/exact merged SHA/);
  pr.merged = true;
  const sha = pr.merge_commit_sha;
  pr.merge_commit_sha = '0'.repeat(40);
  assert.throws(run,/exact merged SHA/);
  pr.merge_commit_sha = sha;
  pr.base.ref = 'other';
  assert.throws(run,/exact merged SHA/);
  pr.base.ref = 'master';
  put(manifest,{items:items.slice(1)});
  assert.throws(run,/concurrent work/);
});

for (const mode of ['one','mismatch','restaged','edited','state','raw']) {
  test(`preserve pending translations: ${mode}`, t => {
    const {run,put,commit,read,git,items} = fixture(t,mode);
    if (mode === 'restaged') {
      items[0].sha = items[1].sha;
      put(manifest,{items});
    }
    if (mode === 'edited') put(pathFor('recruit-0',true),'manual edit');
    if (mode === 'raw') put(`${incoming}/recruit-0.md`,'different source');
    if (mode === 'state') put(state,{processed:{'recruit/0':'updated'}});
    if (!['one','mismatch'].includes(mode)) commit();
    assert.deepEqual(run(),[]);
    assert.equal(read(manifest).items.length,15);
    assert.equal(git('status','--porcelain'),'');
  });
}
