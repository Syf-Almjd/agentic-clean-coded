import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { agents, contents, exists, hash, root } from './paths.mjs';

export const manifestPath = '.agentic/workplace.json';
const source = 'https://github.com/Syf-Almjd/agentic-clean-coded';
const word = /^[\w.+-]{1,100}$/;

export function currentVersion() {
  const version = readFileSync(join(root, 'VERSION'), 'utf8').trim();
  if (!word.test(version)) throw new Error('Invalid VERSION file.');
  return version;
}

const isObject = value => typeof value === 'object' && value !== null && !Array.isArray(value);

// Manifest paths decide what an update may overwrite or delete, so accept only plain names in folders we write.
// ASCII names that never end in a dot leave no room for "..", drive letters or names a filesystem folds together.
function isOurs(agent, path) {
  const { folder, hooks } = agents.get(agent);
  if (!path.split('/').every(part => /^[\w.-]*[\w-]$/.test(part))) return false;
  if (path === 'AGENTS.md' || path === hooks || path === '.agentic/agents-to-merge.md') return true;
  return [folder + '/skills/', '.specify/', '.agentic/guardrails/'].some(prefix => path.startsWith(prefix))
    && path.toLowerCase() !== '.agentic/guardrails/config.json';
}

function problem(data) {
  if (!agents.has(data.agent)) return 'unknown agent';
  if (!['workflow', 'integration'].includes(data.mode)) return 'unknown mode';
  if (typeof data.version !== 'string' || !word.test(data.version)) return 'invalid version';
  if (typeof data.guardrails !== 'boolean') return 'invalid guardrails';
  if (data.style !== null && !(typeof data.style === 'string' && word.test(data.style))) return 'invalid style';
  if (!isObject(data.tools)) return 'invalid tools';
  for (const [category, tool] of Object.entries(data.tools)) {
    if (!word.test(category) || typeof tool !== 'string' || !word.test(tool)) return 'invalid tools';
  }
  if (!isObject(data.files)) return 'invalid files';
  const names = new Set();
  for (const [path, digest] of Object.entries(data.files)) {
    if (!isOurs(data.agent, path)) return 'unsafe path ' + JSON.stringify(path);
    if (typeof digest !== 'string' || !/^[0-9a-f]{64}$/.test(digest)) return 'invalid hash for ' + path;
    names.add(path.toLowerCase());
  }
  return names.size === Object.keys(data.files).length ? undefined : 'paths that differ only by case';
}

// Returns the validated manifest and its bytes, or undefined when the project has none. Refuses symlinks on any recorded path.
export function readManifest(target) {
  const bytes = contents(target, manifestPath);
  if (!bytes) return undefined;
  let data;
  try { data = JSON.parse(bytes.toString('utf8')); } catch { /* Reported below. */ }
  if (isObject(data)) data = { guardrails: false, style: null, tools: {}, ...data };
  const reason = isObject(data) ? problem(data) : 'expected a JSON object';
  if (reason) throw new Error('Malformed ' + manifestPath + ': ' + reason + '. No files changed.');
  for (const path of Object.keys(data.files)) exists(target, path);
  return { data, bytes };
}

const sorted = entries => Object.fromEntries([...entries].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

// Keys this version does not know stay at the end of the file.
function writeManifest(choice, files) {
  const { agent, mode, guardrails, style, tools, source: _source, version: _version, files: _files, ...rest } = choice;
  const data = {
    source, version: currentVersion(), agent, mode, guardrails, style,
    tools: sorted(Object.entries(tools)), files: sorted(files), ...rest,
  };
  const reason = problem(data);
  if (reason) throw new Error('Cannot record this setup: ' + reason);
  return Buffer.from(JSON.stringify(data, null, 2) + '\n');
}

// The operation that brings the manifest up to date, or undefined when nothing changed. Line endings alone don't count.
export function manifestChange(old, choice, files) {
  const content = writeManifest(choice, files);
  if (!old) return { path: manifestPath, action: 'create', content, mode: 0o644 };
  if (old.bytes.toString('utf8').replaceAll('\r\n', '\n') === content.toString('utf8')) return undefined;
  return { path: manifestPath, action: 'update', before: hash(old.bytes), content, mode: 0o644 };
}
