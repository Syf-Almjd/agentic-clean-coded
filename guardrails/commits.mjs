// Scans what a `git commit` would record: the index, plus files the same command line stages first.
import { spawn } from 'node:child_process';
import { lstatSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { read, readGit } from './commands.mjs';
import { git, gitEnv, gitOptions, repository } from './lib.mjs';
import { findSecrets, maxBytes } from './secrets.mjs';
import { stdinText } from './unwrap.mjs';

const diff = ['diff', '--no-ext-diff', '--no-textconv', '--no-color', '--no-relative', '--src-prefix=a/', '--dst-prefix=b/', '-U0', '--inter-hunk-context=0'];

// Remembers folder changes and staged paths while the commands of one line are read in order.
export class CommitWatch {
  constructor(cwd) {
    Object.assign(this, { cwd, stages: [], commits: [] });
  }

  folder(scope) {
    for (let at = scope; at; at = at.parent) if (at.cwd) return at.cwd;
    return this.cwd;
  }

  see({ name, args, command, scope }) {
    const cwd = this.folder(scope);
    if (name === 'cd' || name === 'pushd') {
      const word = read(args).rest[0];
      const target = word?.target;
      if (target === undefined || /^(~|\$HOME)$/.test(target)) scope.cwd = homedir();
      else if (args.some(item => item.text === '-')) scope.cwd = this.cwd;
      else if (/^\$(\(git rev-parse --show-toplevel\)|CLAUDE_PROJECT_DIR|\{CLAUDE_PROJECT_DIR\})$/.test(target)) scope.cwd = repository(cwd)?.root ?? cwd;
      else if (!/^~|[$`]/.test(target)) scope.cwd = resolve(cwd, word.text);
      return;
    }
    if (name !== 'git') return;
    const call = readGit(args);
    if (call.has('--dry-run')) return;
    const at = resolve(cwd, ...call.folders);
    const unknown = call.rest.some(word => /[$`{~]/.test(word.target)) || call.has('--pathspec-from-file');
    const paths = unknown ? [] : call.rest.map(word => word.text);
    if (call.name === 'add' || call.name === 'stage') {
      if (!paths.length && !unknown && !call.has('-A', '--all', '-u', '--update')) return;
      this.stages.push({ cwd: at, paths, untracked: !call.has('-u', '--update'), ignored: call.has('-f', '--force') });
    } else if (call.name === 'commit') {
      const stages = [...this.stages];
      const all = call.has('-a', '--all') || unknown;
      if (all || paths.length) stages.push({ cwd: at, paths: all ? [] : paths, untracked: false });
      const message = [...call.args.map(word => word.text), stdinText(command) ?? ''].join('\n');
      this.commits.push({ cwd: at, stages, message, only: paths.length > 0 && !all && !call.has('-i', '--include') });
    }
  }
}

// Throws when the changes cannot be read: an unchecked commit must not look like a clean one.
export async function scanCommit({ cwd, stages, message, only }) {
  const found = findSecrets(message).map(item => ({ ...item, path: 'the commit message' }));
  const notes = [];
  const repo = repository(cwd);
  if (!repo) return { found, notes };
  const ask = (dir, args) => {
    const output = git(dir, args);
    if (output === null) throw new Error('git ' + args[0] + ' failed');
    return output.split('\0').filter(Boolean);
  };
  const base = git(repo.root, ['rev-parse', '-q', '--verify', 'HEAD^{commit}'])?.trim()
    ?? ask(repo.root, ['hash-object', '-t', 'tree', '/dev/null'])[0].trim();
  const restaged = new Set(); // Their content comes from the working tree instead of the index.
  for (const stage of stages) {
    if (repository(stage.cwd)?.root !== repo.root) continue;
    const dir = stage.paths.length ? stage.cwd : repo.root;
    const paths = ['--', ...(stage.paths.length ? stage.paths : ['.'])];
    for (const path of ask(dir, ['diff', '--name-only', '--no-relative', '-z', ...paths])) restaged.add(path);
    if (!stage.untracked) continue;
    const exclude = stage.ignored ? [] : ['--exclude-standard'];
    for (const path of ask(dir, ['ls-files', '--others', '--full-name', '-z', ...exclude, ...paths])) scanFile(repo.root, path, found, notes);
  }
  if (!only) await scanDiff(repo.root, ['--cached'], path => !restaged.has(path), found, notes);
  if (restaged.size) await scanDiff(repo.root, [base], path => restaged.has(path), found, notes);
  return { found, notes };
}

function scanFile(root, path, found, notes) {
  const info = lstatSync(join(root, path), { throwIfNoEntry: false });
  if (!info?.isFile()) return;
  if (info.size > maxBytes) { notes.push('skipped ' + path + ' (larger than 1 MiB)'); return; }
  const bytes = readFileSync(join(root, path));
  if (bytes.subarray(0, 8000).includes(0)) notes.push('skipped ' + path + ' (binary)');
  else found.push(...findSecrets(bytes.toString('utf8')).map(item => ({ ...item, path })));
}

// Reads the diff as a stream, so its size does not matter. Only added lines count.
async function scanDiff(cwd, args, wanted, found, notes) {
  const child = spawn('git', [...gitOptions, ...diff, ...args, '--'], { cwd, env: gitEnv(), stdio: ['ignore', 'pipe', 'ignore'] });
  const status = new Promise((done, fail) => child.on('error', fail).on('close', done));
  status.catch(() => {});
  let file = null;
  let removed = 0;
  let added = 0;
  const flush = () => {
    if (file?.size > maxBytes) notes.push('skipped ' + file.path + ' (larger than 1 MiB)');
    else for (const { start, lines } of file?.hunks ?? []) found.push(...findSecrets(lines.join('\n'), start).map(item => ({ ...item, path: file.path })));
    file = null;
  };
  const name = text => text.replace(/\t$/, '').replace(/^"(.*)"$/, '$1').replace(/^b\//, '');
  const take = line => {
    if (removed > 0 || added > 0) {
      if (line[0] === '-') removed--;
      else if (line[0] === '+') {
        added--;
        if (!file) return;
        file.size += Buffer.byteLength(line);
        if (file.size > maxBytes) file.hunks = [];
        else file.hunks.at(-1).lines.push(line.slice(1));
      }
      return;
    }
    const hunk = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (hunk) {
      removed = Number(hunk[1] ?? 1);
      added = Number(hunk[3] ?? 1);
      file?.hunks.push({ start: Number(hunk[2]), lines: [] });
    } else if (line.startsWith('diff --')) flush();
    else if (line.startsWith('+++ ') && line !== '+++ /dev/null') {
      const path = name(line.slice(4));
      if (wanted(path)) file = { path, size: 0, hunks: [] };
    } else if (/^Binary files .* differ$/.test(line) && !line.endsWith(' and /dev/null differ')) {
      const path = name(line.slice(line.lastIndexOf(' and ') + 5, -' differ'.length));
      if (wanted(path)) notes.push('skipped ' + path + ' (binary)');
    }
  };
  let rest = '';
  child.stdout.setEncoding('utf8');
  for await (const chunk of child.stdout) {
    const lines = (rest + chunk).split('\n');
    rest = lines.pop();
    lines.forEach(take);
  }
  if (rest) take(rest);
  flush();
  if (await status !== 0) throw new Error('git diff failed');
}
