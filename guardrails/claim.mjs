// Reserves paths for a task, so agents on other branches and worktrees stay out of them.
import { mkdirSync, rmdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { claimsFolder, covers, describe, inside, owns, readClaims, repository } from './lib.mjs';

const usage = 'Usage: claim.mjs claim <task> <path...> | list | release <task>';

function print(claim) {
  console.log([claim.task, claim.branch ?? '(detached)', claim.worktree, claim.paths.map(path => path || '.').join(', ')].join('  '));
}

function add(repo, task, given) {
  if (task.length > 100 || task.startsWith('-') || /[\x00-\x1f\x7f]/.test(task)) throw new Error('Use a short task name without control characters.');
  const paths = [...new Set(given.map(path => {
    const result = inside(repo.root, resolve(path.replace(/\/\*\*?$/, '')));
    if (result === null) throw new Error('Outside this repository: ' + path);
    if (result.includes('*')) throw new Error('Claim a folder or file instead of a pattern: ' + path);
    return result;
  }))];
  const claims = readClaims(repo);
  const existing = claims.find(claim => claim.task === task);
  if (existing && !owns(repo, existing)) throw new Error('Already claimed: ' + describe(existing));
  for (const claim of claims.filter(item => !owns(repo, item))) {
    const taken = claim.paths.find(path => paths.some(mine => covers(path, mine) || covers(mine, path)));
    if (taken !== undefined) throw new Error('Refused: ' + (taken || '.') + ' is claimed by ' + describe(claim));
  }
  const claim = {
    task, branch: repo.branch, worktree: repo.root,
    paths: [...new Set([...(existing?.paths ?? []), ...paths])], claimed: new Date().toISOString(),
  };
  writeFileSync(join(claimsFolder(repo), encodeURIComponent(task) + '.json'), JSON.stringify(claim, null, 2) + '\n');
  print(claim);
}

function release(repo, task) {
  const claim = readClaims(repo).find(item => item.task === task);
  if (!claim) throw new Error('No claim named ' + task);
  unlinkSync(claim.file);
  console.log('Released ' + (owns(repo, claim) ? task : describe(claim) + ', which belonged to other work'));
}

// Two agents may claim at the same moment, so check and write under one lock.
async function locked(repo, action) {
  const lock = join(claimsFolder(repo), '.lock');
  mkdirSync(claimsFolder(repo), { recursive: true });
  for (let attempt = 0; ; attempt++) {
    try { mkdirSync(lock); break; } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const age = Date.now() - (statSync(lock, { throwIfNoEntry: false })?.mtimeMs ?? Date.now());
      if (age > 30_000) { try { rmdirSync(lock); } catch { /* Another process removed it. */ } }
      if (attempt > 200) throw new Error('Claims are locked. If no other claim is running, remove ' + lock);
      await new Promise(done => setTimeout(done, 25 + Math.random() * 25));
    }
  }
  try { action(); } finally { rmdirSync(lock); }
}

try {
  const [command, task, ...paths] = process.argv.slice(2);
  const valid = (command === 'claim' && task && paths.length && paths.every(Boolean))
    || (command === 'list' && task === undefined) || (command === 'release' && task && !paths.length);
  if (!valid) throw new Error(usage);
  const repo = repository(process.cwd());
  if (!repo) throw new Error('Claims need a Git repository with a working tree. Run this inside one.');
  if (command === 'list') {
    const claims = readClaims(repo);
    if (claims.length) claims.forEach(print); else console.log('No claims.');
  } else await locked(repo, () => (command === 'claim' ? add(repo, task, paths) : release(repo, task)));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
