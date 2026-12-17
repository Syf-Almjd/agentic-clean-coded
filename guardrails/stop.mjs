// Runs when the agent wants to finish. If code changed since the last green run, the configured tests must pass.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { git, projectRoot, readConfig, readInput, repository, warn, workingFolder } from './lib.mjs';

const maxBlocks = 3; // Not every agent reports that a stop hook is active, so never hold one forever.
const isCode = path => !/\.(md|mdx|markdown)$/i.test(path);

// Hash of every file except Markdown, the same before and after a commit.
function fingerprint(root) {
  const list = args => git(root, ['ls-files', '-z', ...args])?.split('\0').filter(Boolean);
  const tracked = list(['-s']);
  const changed = list(['-m', '-o', '--exclude-standard']);
  if (!tracked || !changed) return null;
  const files = new Map(tracked.map(entry => {
    const tab = entry.indexOf('\t');
    return [entry.slice(tab + 1), entry.slice(0, tab).split(' ')[1]];
  }));
  for (const path of changed) {
    const info = lstatSync(join(root, path), { throwIfNoEntry: false });
    if (!info) files.delete(path);
    else if (info.size > 50 * 1024 * 1024) files.set(path, info.size + ':' + info.mtimeMs);
    else if (info.isFile() || info.isSymbolicLink()) {
      const body = info.isFile() ? readFileSync(join(root, path)) : Buffer.from(readlinkSync(join(root, path)));
      files.set(path, createHash('sha1').update('blob ' + body.length + '\0').update(body).digest('hex'));
    }
  }
  const hash = createHash('sha256');
  for (const path of [...files.keys()].filter(isCode).sort()) hash.update(path + '\0' + files.get(path) + '\0');
  return hash.digest('hex');
}

function codeIsDirty(root) {
  const entries = (git(root, ['status', '--porcelain', '-z', '--no-renames', '--untracked-files=all', '--', '.']) ?? '').split('\0').filter(Boolean);
  return entries.some(entry => isCode(entry.slice(3)));
}

function runTests(command, root, seconds) {
  return new Promise(done => {
    const child = spawn(command, { shell: true, cwd: root, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    let late = false;
    let grace;
    const finish = status => {
      clearTimeout(timer);
      clearTimeout(grace);
      // A server left behind by the tests may keep the pipes open.
      for (const stream of [child.stdout, child.stderr]) stream?.destroy();
      done({ status, late, output });
    };
    const timer = setTimeout(() => {
      late = true;
      try { if (process.platform === 'win32') child.kill('SIGKILL'); else process.kill(-child.pid, 'SIGKILL'); } catch { /* Already gone. */ }
    }, Math.min(seconds * 1000, 2 ** 31 - 1));
    for (const stream of [child.stdout, child.stderr]) {
      stream.setEncoding('utf8').on('data', text => { output = (output + text).slice(-64 * 1024); });
    }
    child.on('error', error => { output += error.message; finish(1); });
    child.on('close', finish);
    child.on('exit', status => { grace = setTimeout(finish, 1000, status); });
  });
}

async function main() {
  const data = await readInput();
  if (!data || data.stop_hook_active || data.stopHookActive) return;
  const root = projectRoot(workingFolder(data));
  const { test, timeout } = readConfig(root);
  if (!test) return;
  const repo = repository(root);
  if (!repo) return warn('the test gate needs a Git repository, so no tests ran.');
  const file = join(repo.gitDir, 'agentic-stop.json');
  let state = {};
  try { state = JSON.parse(readFileSync(file, 'utf8')) ?? {}; } catch { /* No earlier run. */ }
  const save = next => {
    try { writeFileSync(file, JSON.stringify(next) + '\n'); } catch (error) { warn('could not remember the result: ' + error.message); }
  };
  const before = fingerprint(root);
  if (!before) return warn('could not list the changed files, so no tests ran.');
  if (state.test === test && state.code === before) return;
  // Without an earlier result, untouched code counts as the starting point.
  if (!state.code && !codeIsDirty(root)) return save({ test, code: before });

  const { status, late, output } = await runTests(test, root, timeout);
  if (status === 0 && !late) return save({ test, code: fingerprint(root) });
  const session = String(data.session_id ?? data.sessionId ?? '');
  const blocks = state.session === session ? (state.blocks ?? 0) + 1 : 1;
  if (blocks > maxBlocks) {
    save({ ...state, session, blocks: 0 });
    return warn('tests still fail after ' + maxBlocks + ' attempts, so the agent may stop.');
  }
  save({ ...state, session, blocks });
  const tail = output.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '').trimEnd().split(/\r?\n/).slice(-40).join('\n').slice(-8000);
  const result = late ? 'timed out after ' + timeout + ' seconds' : 'failed (exit ' + status + ')';
  const reason = 'The project tests ' + result + ': ' + test + '\nFix the cause. If it is unrelated to your change, tell the user.\n\n' + tail;
  process.stdout.write(JSON.stringify({ decision: 'block', reason }) + '\n');
}

try { await main(); } catch (error) { warn('internal error, so no tests ran: ' + error.message); }
