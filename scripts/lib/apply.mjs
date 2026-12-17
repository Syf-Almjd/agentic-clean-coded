import {
  closeSync, fchmodSync, mkdirSync, openSync, readFileSync, renameSync, rmdirSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { hash, locate, stat } from './paths.mjs';

const suffix = '.agentic-backup';

function makeFolders(target, path, undo) {
  let dir = target;
  for (const part of path.split('/').slice(0, -1)) {
    dir = join(dir, part);
    const info = stat(dir);
    if (info && !info.isDirectory()) throw new Error('Expected directory: ' + dir);
    if (info) continue;
    const created = dir;
    mkdirSync(created);
    undo.push({ run: () => rmdirSync(created), failure: 'Could not remove folder ' + created });
  }
}

// Rename the original instead of copying it, so restoring keeps its bytes and mode and needs no disk space.
function setAside(dest, before, undo) {
  const info = stat(dest);
  if (!info?.isFile() || hash(readFileSync(dest)) !== before) throw new Error('File changed during the run: ' + dest);
  const backup = dest + suffix;
  if (stat(backup)) throw new Error('Found a backup from an interrupted run. Restore or delete it first: ' + backup);
  renameSync(dest, backup);
  undo.push({ run: () => renameSync(backup, dest), failure: 'Could not restore ' + dest + '. The original is ' + backup });
  return { backup, mode: info.mode & 0o777 };
}

// Keep the project's permissions and follow only the source's executable flag.
function keepMode(current, source) {
  return source & 0o100 ? current | ((current & 0o444) >> 2) : current & ~0o111;
}

function write(dest, file, previousMode, undo) {
  const handle = openSync(dest, 'wx', file.mode);
  undo.push({ run: () => unlinkSync(dest), failure: 'Could not remove ' + dest });
  try {
    writeFileSync(handle, file.content);
    if (previousMode !== undefined) fchmodSync(handle, keepMode(previousMode, file.mode));
  } finally {
    closeSync(handle);
  }
}

function restore(undo, error) {
  const failures = [];
  for (const step of undo.reverse()) {
    try { step.run(); } catch { failures.push(step.failure); }
  }
  throw new Error([error.message, ...failures].join('\n'), { cause: error });
}

// Remove folders a deletion left empty. Top-level folders such as .claude stay.
function tidy(target, path) {
  let dir = path;
  while (dirname(dirname(dir)) !== '.') {
    dir = dirname(dir);
    try { rmdirSync(locate(target, dir)); } catch { return; }
  }
}

// Each file has a path and an action: create, update or remove. Updates and removals carry the expected hash in before.
export function apply(target, files) {
  const undo = [];
  const backups = [];
  try {
    for (const file of files) {
      const dest = locate(target, file.path);
      makeFolders(target, file.path, undo);
      const original = file.action === 'create' ? undefined : setAside(dest, file.before, undo);
      if (original) backups.push(original.backup);
      if (file.action !== 'remove') write(dest, file, original?.mode, undo);
    }
  } catch (error) {
    restore(undo, error);
  }
  for (const backup of backups) {
    try { unlinkSync(backup); } catch { console.warn('Could not delete ' + backup); }
  }
  for (const file of files) if (file.action === 'remove') tidy(target, file.path);
}
