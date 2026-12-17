import { createHash } from 'node:crypto';
import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../../', import.meta.url));

// Folder for skills and file for project hooks, per agent. Project paths always use forward slashes.
export const agents = new Map([
  ['codex', { folder: '.agents', hooks: '.codex/hooks.json' }],
  ['claude', { folder: '.claude', hooks: '.claude/settings.json' }],
  ['copilot', { folder: '.github', hooks: '.github/hooks/agentic.json' }],
]);

export function stat(path) {
  return lstatSync(path, { throwIfNoEntry: false });
}

export function hash(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

export function locate(target, path) {
  return join(target, ...path.split('/'));
}

// Check every ancestor before touching anything. Existing user files always win.
export function exists(target, path, directory = false) {
  const parts = path.split('/');
  let current = target;
  for (const [index, part] of parts.entries()) {
    current = join(current, part);
    const info = stat(current);
    if (!info) return false;
    if (info.isSymbolicLink()) throw new Error('Refusing symlink: ' + current);
    if (index < parts.length - 1 || directory) {
      if (!info.isDirectory()) throw new Error('Expected directory: ' + current);
    } else if (!info.isFile()) {
      throw new Error('Expected regular file: ' + current);
    }
  }
  return true;
}

// Contents of a project file, or undefined when it is absent.
export function contents(target, path) {
  return exists(target, path) ? readFileSync(locate(target, path)) : undefined;
}
