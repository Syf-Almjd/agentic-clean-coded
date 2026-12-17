import { readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { collect, commitAll, git, overlay, writeFiles } from './files.mjs';
import { removeFolder, runProcess, tempFolder } from './process.mjs';

const checksFolder = '.eval-checks';
const isTest = path => /^test\/.*\.test\.mjs$/.test(path);
// Agent instructions, specs and handoffs are counted apart, so the workplace's own records don't look like product code.
const isRecord = path => /^(\.[^/]+\/|specs\/|(AGENTS|CLAUDE|GLOSSARY)\.md$)/.test(path);

// Agent code runs here, so it gets no credentials from the environment. The exact count stops an early exit from passing.
async function runTests(dir, paths, expected) {
  const result = await runProcess(process.execPath, ['--test', '--test-reporter=tap', ...paths], {
    cwd: dir, env: { PATH: process.env.PATH, HOME: dir, TMPDIR: dir }, timeout: 60_000,
  });
  const count = name => Number([...result.stdout.matchAll(new RegExp('^# ' + name + ' (\\d+)$', 'gm'))].at(-1)?.[1] ?? 0);
  return {
    passed: result.status === 0 && !result.timedOut && count('pass') === expected,
    ran: count('tests'),
    failures: [...result.stdout.matchAll(/^\s*not ok \d+ - (.*)$/gm)].map(match => match[1]),
  };
}

function changes(dir, base, after) {
  git(dir, 'init', '--quiet', '--template=');
  writeFiles(dir, base);
  commitAll(dir, 'before');
  for (const name of readdirSync(dir)) if (name !== '.git') rmSync(join(dir, name), { recursive: true });
  writeFiles(dir, after);
  git(dir, 'add', '--all', '--force');
  const rows = git(dir, 'diff', '--cached', '--numstat', '--no-renames', '-z').split('\0').filter(Boolean).map(row => {
    const [added, removed, ...path] = row.split('\t');
    return { added: Number(added) || 0, removed: Number(removed) || 0, path: path.join('\t') };
  });
  return { rows, patch: git(dir, 'diff', '--cached', '--no-renames', '--no-ext-diff').slice(0, 100_000) };
}

// Scores a copy in a new folder, after the agent has stopped. base and after come from collect().
export async function score(task, base, after) {
  const diffDir = tempFolder();
  const testDir = tempFolder();
  try {
    const { rows, patch } = changes(diffDir, base.files, after.files);
    const product = rows.filter(row => !isRecord(row.path));
    const added = product.reduce((total, row) => total + row.added, 0);
    const forbidden = after.problems.concat(rows
      .filter(({ path }) => task.forbidden.some(rule => rule.endsWith('/') ? path.startsWith(rule) : path === rule))
      .map(({ path }) => 'changed ' + path));
    if (task.limits && product.length > task.limits.files) forbidden.push('touched ' + product.length + ' files, limit ' + task.limits.files);
    if (task.limits && added > task.limits.added) forbidden.push('added ' + added + ' lines, limit ' + task.limits.added);

    // The original tests replace the agent's copies, so weakening a test does not help.
    const tests = new Map([...base.files].filter(([path]) => isTest(path)));
    const checks = new Map([...collect(join(task.dir, 'checks')).files].map(([path, file]) => [checksFolder + '/' + path, file]));
    const existing = new Map([...after.files].filter(([path]) => !path.startsWith(checksFolder + '/')));
    writeFiles(testDir, overlay(existing, tests));
    const regression = await runTests(testDir, [...tests.keys()], task.tests);
    writeFiles(testDir, checks);
    const acceptance = await runTests(testDir, [...checks.keys()].filter(path => path.endsWith('.test.mjs')), task.checks);
    return {
      accepted: acceptance.passed, existingTestsPass: regression.passed, forbidden,
      added, removed: product.reduce((total, row) => total + row.removed, 0), files: product.length, recordFiles: rows.length - product.length,
      checksRan: acceptance.ran, failures: [...acceptance.failures, ...regression.failures], patch,
    };
  } finally {
    removeFolder(diffDir);
    removeFolder(testDir);
  }
}
