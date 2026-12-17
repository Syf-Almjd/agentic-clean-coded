import { spawn } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const running = new Set();
const folders = new Set();

export function tempFolder() {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'eval-')));
  folders.add(dir);
  return dir;
}

export function removeFolder(dir) {
  try { rmSync(dir, { recursive: true, force: true }); } catch (error) { console.error('Could not remove ' + dir + '. ' + error.message); }
  folders.delete(dir);
}

// Children lead their own process group, so one signal reaches everything they started.
function signalGroup(child, signal) {
  try { process.kill(-child.pid, signal); } catch (error) { if (error.code !== 'ESRCH' && error.code !== 'EPERM') throw error; }
}

// Ctrl-C does not reach a separate process group. Without this an agent would keep running and spending.
export function stopEverything() {
  for (const child of running) signalGroup(child, 'SIGKILL');
  for (const dir of folders) removeFolder(dir);
}

// Arguments and stdin are passed as data. No shell is involved.
export function runProcess(command, args, { cwd, env, input = '', timeout }) {
  return new Promise(resolve => {
    const started = performance.now();
    const child = spawn(command, args, { cwd, env, detached: true, stdio: ['pipe', 'pipe', 'pipe'] });
    const output = { stdout: '', stderr: '' };
    let timedOut = false;
    let finished = false;
    const timers = [];
    const finish = (status, error) => {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      running.delete(child);
      resolve({ status, timedOut, error, seconds: Math.round((performance.now() - started) / 100) / 10, ...output });
    };
    for (const name of ['stdout', 'stderr']) {
      child[name].setEncoding('utf8').on('data', chunk => { output[name] += chunk; });
    }
    child.on('error', error => finish(null, error.message));
    if (!child.pid) return;
    running.add(child);
    child.stdin.on('error', () => { /* The process exited without reading its input. */ });
    child.stdin.end(input);
    timers.push(setTimeout(() => {
      timedOut = true;
      signalGroup(child, 'SIGTERM');
      timers.push(setTimeout(() => signalGroup(child, 'SIGKILL'), 3000));
    }, timeout));
    child.on('exit', status => {
      // Leftover background processes could still edit files or hold the pipes open.
      signalGroup(child, 'SIGKILL');
      timers.push(setTimeout(() => finish(status), 2000));
    });
    child.on('close', status => finish(status));
  });
}
