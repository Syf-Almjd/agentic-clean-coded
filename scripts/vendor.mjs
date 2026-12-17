#!/usr/bin/env node
// Bundles third-party Markdown listed in tools/sources.json, byte for byte. Fetched files are data and never run.
// Usage: node scripts/vendor.mjs                  write every file at its pinned commit
//        node scripts/vendor.mjs --check          compare with the pinned commit (must match) and upstream's default branch
//        node scripts/vendor.mjs --update [name]  pin upstream's latest commit, then write its files
import { execFileSync } from 'node:child_process';
import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = 'tools/sources.json';
const usage = 'Usage: node scripts/vendor.mjs [--check | --update [name]]';
const safePath = /^(?!.*(?:^|\/)\.{1,2}(?:\/|$))[\w.-]+(?:\/[\w.-]+)*$/;

let token;
function headers(api) {
  if (!api) return { 'user-agent': 'freshness-check' };
  token ??= process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN ?? (() => {
    try { return execFileSync('gh', ['auth', 'token'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; }
  })();
  return { 'user-agent': 'freshness-check', ...(token && { authorization: 'Bearer ' + token }) };
}

async function get(url, api = false) {
  const response = await fetch(url, { headers: headers(api), signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(url + ' returned ' + response.status);
  return Buffer.from(await response.arrayBuffer());
}

async function latestCommit(repo) {
  const { sha } = JSON.parse(await get('https://api.github.com/repos/' + repo + '/commits/HEAD', true));
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error('Unexpected latest commit for ' + repo);
  return sha;
}

export function readSources(base = root) {
  const sources = JSON.parse(readFileSync(join(base, manifest), 'utf8'));
  const seen = new Set();
  for (const [name, source] of Object.entries(sources)) {
    const fail = reason => { throw new Error(manifest + ': ' + name + ' ' + reason); };
    if (!/^[\w.-]+\/[\w.-]+$/.test(source.repo)) fail('has an invalid repo');
    if (!/^[0-9a-f]{40}$/.test(source.commit)) fail('needs a full commit hash');
    if (!source.notices?.includes('LICENSE')) fail('must bundle its LICENSE');
    for (const { dest, path } of entries(source)) {
      if (!safePath.test(path)) fail('has an unsafe upstream path: ' + path);
      if (!safePath.test(dest) || !dest.startsWith('workflow/')) fail('writes outside workflow/: ' + dest);
      if (seen.has(dest)) fail('lists a file twice: ' + dest);
      seen.add(dest);
    }
  }
  return sources;
}

// Every folder carries its own copy of the notices, so an installed skill keeps its license.
function entries(source) {
  return Object.entries(source.folders).flatMap(([folder, files]) =>
    [...source.notices.map(name => [name, name]), ...Object.entries(files)]
      .map(([name, path]) => ({ dest: folder + '/' + name, path })));
}

async function fetchFiles(source, commit) {
  const paths = [...new Set(entries(source).map(entry => entry.path))];
  return new Map(await Promise.all(paths.map(async path => {
    const content = await get('https://raw.githubusercontent.com/' + source.repo + '/' + commit + '/' + path);
    if (!content.length) throw new Error('Empty upstream file: ' + source.repo + '/' + path);
    return [path, content];
  })));
}

function upstreamNote(source, files) {
  const project = source.repo.split('/')[1];
  return '# Source\n\n' + source.author + ', [' + project + '](https://github.com/' + source.repo + '/tree/' + source.commit + '), '
    + source.license + ' (see ' + source.notices.join(', ') + ').\n\n'
    + Object.entries(files).map(([name, path]) => '- [' + name + '](' + name + ') from `' + path + '`\n').join('');
}

function desired(source, fetched) {
  return [
    ...entries(source).map(({ dest, path }) => ({ dest, content: fetched.get(path) })),
    ...Object.entries(source.folders).map(([folder, files]) =>
      ({ dest: folder + '/UPSTREAM.md', content: Buffer.from(upstreamNote(source, files)) })),
  ];
}

// Returns null for a missing file. A symlink anywhere on the path could redirect a write, so refuse it.
function current(dest) {
  let path = root;
  for (const part of dest.split('/')) {
    path = join(path, part);
    const info = lstatSync(path, { throwIfNoEntry: false });
    if (!info) return null;
    if (info.isSymbolicLink()) throw new Error('Refusing symlink: ' + path);
  }
  return readFileSync(path);
}

// Upstream files that changed after the pinned commit. An unrelated newer commit does not count.
export async function behind(source) {
  const latest = await latestCommit(source.repo);
  if (latest === source.commit) return { latest, files: [] };
  const [pinned, head] = await Promise.all([fetchFiles(source, source.commit), fetchFiles(source, latest)]);
  return { latest, files: [...pinned].filter(([path, content]) => !content.equals(head.get(path))).map(([path]) => path) };
}

async function check(sources) {
  let failed = false;
  for (const [name, source] of Object.entries(sources)) {
    for (const { dest, content } of desired(source, await fetchFiles(source, source.commit))) {
      const local = current(dest);
      if (local?.equals(content)) continue;
      failed = true;
      console.log((local ? 'CHANGED ' : 'MISSING ') + dest);
    }
    const { latest, files } = await behind(source);
    console.log(files.length ? 'BEHIND ' + name + ' ' + source.commit.slice(0, 7) + ' -> ' + latest.slice(0, 7) + ': ' + files.join(', ')
      : 'CURRENT ' + name + ' ' + source.commit.slice(0, 7) + ' has the same content as upstream ' + latest.slice(0, 7));
  }
  if (failed) throw new Error('Bundled files differ from their pinned commit. Run make vendor to restore them.');
}

async function write(sources, names, update) {
  const pins = Object.fromEntries(names.map(name => [name, sources[name].commit]));
  if (update) await Promise.all(names.map(async name => { sources[name].commit = await latestCommit(sources[name].repo); }));
  const groups = await Promise.all(names.map(async name =>
    desired(sources[name], await fetchFiles(sources[name], sources[name].commit))));
  const changed = groups.flat().filter(({ dest, content }) => !current(dest)?.equals(content));
  for (const { dest, content } of changed) {
    mkdirSync(dirname(join(root, dest)), { recursive: true });
    writeFileSync(join(root, dest), content);
    console.log('WRITE ' + dest);
  }
  if (update) {
    // Replace only the commit values, so the layout of the manifest survives.
    const text = readFileSync(join(root, manifest), 'utf8');
    writeFileSync(join(root, manifest), names.reduce((out, name) => out.replace(pins[name], sources[name].commit), text));
  }
  for (const name of names) console.log('PINNED ' + name + ' ' + sources[name].commit);
  console.log(changed.length ? 'Review the diff before committing. Upstream text becomes agent instructions.' : 'Already up to date.');
}

async function main() {
  const [flag, name, ...rest] = process.argv.slice(2);
  if (rest.length || (flag && !['--check', '--update'].includes(flag)) || (name && flag !== '--update')) throw new Error(usage);
  const sources = readSources();
  if (name && !Object.hasOwn(sources, name)) throw new Error('Unknown source: ' + name + '. Choose ' + Object.keys(sources).join(', ') + '.');
  if (flag === '--check') await check(sources);
  else await write(sources, name ? [name] : Object.keys(sources), flag === '--update');
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
