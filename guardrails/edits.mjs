// Checks file edits from Claude Code, Codex patches and Copilot: claimed paths and new credentials.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { covers, describe, inside, isPatch, owns, readClaims, real, repository } from './lib.mjs';
import { findSecrets, maxBytes } from './secrets.mjs';

const pick = (source, names) => names.map(name => source?.[name]).find(value => typeof value === 'string');
const pathNames = ['file_path', 'filePath', 'path', 'file', 'filename', 'notebook_path', 'target_file'];
const newNames = ['content', 'file_text', 'fileText', 'new_string', 'newString', 'new_str', 'newStr', 'new_text', 'newText', 'new_source', 'insert_text'];
const oldNames = ['old_string', 'oldString', 'old_str', 'oldStr', 'old_text', 'oldText'];

// Each change is { path, text, old, patch }.
export function changesOf(args) {
  const patch = Object.values(args).find(isPatch);
  if (patch) return patchChanges(patch);
  if (args.command === 'view') return [];
  const path = pick(args, pathNames);
  const parts = [args, ...[args.edits, args.replacements].flatMap(list => Array.isArray(list) ? list : [])];
  return parts.flatMap(part => {
    const target = pick(part, pathNames) ?? path;
    const text = pick(part, newNames);
    return target && (text !== undefined || part === args) ? [{ path: target, text: text ?? '', old: pick(part, oldNames) ?? '' }] : [];
  });
}

export function patchChanges(patch) {
  const changes = [];
  let current;
  for (const line of patch.split(/\r?\n/)) {
    const header = /^\*\*\* (Add File|Update File|Delete File|Move to): (.+?)\s*$/.exec(line);
    if (header) changes.push(current = { path: header[2], text: '', old: '', patch: header[1] !== 'Add File' });
    else if (current && line[0] === '+') current.text += line.slice(1) + '\n';
    else if (current && /^[- ]/.test(line)) current.old += line.slice(1) + '\n';
  }
  return changes;
}

const absolute = (cwd, path) => resolve(cwd, path.replace(/^~(?=\/)/, homedir()));

// The reason an edit is not allowed because other work holds the path, or null.
export function claimedBy(changes, cwd) {
  const repos = new Map();
  for (const { path } of changes) {
    const full = real(absolute(cwd, path));
    let dir = dirname(full);
    while (!existsSync(dir)) dir = dirname(dir);
    if (!repos.has(dir)) {
      const repo = repository(dir);
      repos.set(dir, { repo, claims: repo ? readClaims(repo).filter(claim => !owns(repo, claim)) : [] });
    }
    const { repo, claims } = repos.get(dir);
    if (!claims.length) continue;
    const name = inside(repo.root, full);
    const claim = claims.find(item => name !== null && item.paths.some(claimed => covers(claimed, name)));
    if (claim) return name + ' is claimed by ' + describe(claim) + '. Leave it alone and tell the user.';
  }
  return null;
}

export function newSecrets(changes, cwd) {
  return changes.flatMap(({ path, text, old, patch }) => {
    const found = findSecrets(text).filter(({ value }) => !old.includes(value));
    if (!found.length) return [];
    const file = absolute(cwd, path);
    const info = statSync(file, { throwIfNoEntry: false });
    const current = info?.isFile() && info.size <= maxBytes ? readFileSync(file, 'utf8') : '';
    const offset = old && !patch ? current.slice(0, Math.max(current.indexOf(old), 0)).split('\n').length - 1 : 0;
    return found.filter(({ value }) => !current.includes(value))
      .map(({ line, kind }) => ({ path, kind, line: patch ? 'added line ' + line : line + offset }));
  });
}
