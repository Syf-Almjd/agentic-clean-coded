// Shared by guard.mjs, stop.mjs and claim.mjs. No dependencies.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const folder = join('.agentic', 'guardrails');
export const isPatch = value => typeof value === 'string' && value.trimStart().startsWith('*** Begin Patch');

export function warn(message) {
  process.stderr.write('agentic guardrails: ' + message + '\n');
}

export async function readInput() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch { /* Reported below. */ }
  warn('could not read the hook input, so nothing was checked.');
  return null;
}

// Claude Code and Codex send snake_case. Copilot may send camelCase with the arguments as a JSON string.
export function toolCall(data) {
  let args = data.tool_input ?? data.toolInput ?? data.toolArgs ?? data.tool_args ?? {};
  if (typeof args === 'string') {
    try { args = isPatch(args) ? { command: args } : JSON.parse(args); } catch {
      warn('could not read the tool arguments, so nothing was checked.');
      args = {};
    }
  }
  if (!args || typeof args !== 'object') args = {};
  return { tool: String(data.tool_name ?? data.toolName ?? ''), args, cwd: workingFolder(data) };
}

export function workingFolder(data) {
  return typeof data.cwd === 'string' && existsSync(data.cwd) ? data.cwd : process.cwd();
}

export function gitEnv() {
  const env = { ...process.env, GIT_OPTIONAL_LOCKS: '0', LC_ALL: 'C' };
  for (const name of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_PREFIX']) delete env[name];
  return env;
}

// Settings that keep a repository's own config from running programs or changing the output.
export const gitOptions = ['-c', 'core.fsmonitor=false', '-c', 'core.quotePath=false'];

// Output of a Git command, or null when it fails.
export function git(cwd, args) {
  const result = spawnSync('git', [...gitOptions, ...args], { cwd, env: gitEnv(), encoding: 'utf8', maxBuffer: 2 ** 28 });
  return result.error || result.status !== 0 ? null : result.stdout;
}

export function repository(cwd) {
  const output = git(cwd, ['rev-parse', '--show-toplevel', '--absolute-git-dir', '--git-common-dir']);
  if (!output) return null;
  const [root, gitDir, common] = output.split('\n');
  const branch = git(cwd, ['symbolic-ref', '--short', '-q', 'HEAD'])?.trim() || null; // null when HEAD is detached
  return { root, gitDir, common: resolve(real(cwd), common), branch };
}

// The real path, also for a file that does not exist yet.
export function real(path) {
  try { return realpathSync.native(path); } catch {
    const parent = dirname(path);
    return parent === path ? path : join(real(parent), basename(path));
  }
}

// Path inside the repository with forward slashes, '' for the root itself, null when it is outside.
export function inside(root, path) {
  const result = relative(real(root), real(path)).split(sep).join('/');
  return result === '..' || result.startsWith('../') || /^[A-Za-z]:/.test(result) ? null : result;
}

// The project that holds these guardrails: the closest one at or above the working folder, inside its repository.
export function projectRoot(cwd) {
  const top = git(cwd, ['rev-parse', '--show-toplevel'])?.trim();
  for (let dir = real(cwd); ; dir = dirname(dir)) {
    if (existsSync(join(dir, folder, 'stop.mjs'))) return dir;
    if (!top || dir === real(top) || dir === dirname(dir)) break;
  }
  return here.endsWith(sep + folder) ? resolve(here, '..', '..') : real(top ?? cwd);
}

export function readConfig(root) {
  const file = join(root, folder, 'config.json');
  let config = {};
  try { config = JSON.parse(readFileSync(file, 'utf8')); } catch (error) {
    if (error.code !== 'ENOENT') warn('could not read ' + join(folder, 'config.json') + ', so the defaults apply. Fix the file.');
  }
  return {
    test: typeof config?.test === 'string' && config.test.trim() ? config.test : null,
    timeout: config?.testTimeoutSeconds > 0 ? Number(config.testTimeoutSeconds) : 300,
    allow: Array.isArray(config?.allow) ? config.allow.filter(item => typeof item === 'string').map(item => item.trim()) : [],
  };
}

// Claims live in the shared Git folder, so every worktree sees them and Git never commits them.
export const claimsFolder = repo => join(repo.common, 'agentic-claims');

export function readClaims(repo) {
  const dir = claimsFolder(repo);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter(name => name.endsWith('.json')).sort().flatMap(name => {
    try {
      const claim = JSON.parse(readFileSync(join(dir, name), 'utf8'));
      if (typeof claim.task === 'string' && Array.isArray(claim.paths) && claim.paths.every(path => typeof path === 'string')) {
        return [{ ...claim, file: join(dir, name) }];
      }
    } catch { /* Reported below. */ }
    warn('ignoring a damaged claim: ' + join(dir, name));
    return [];
  });
}

// With a detached HEAD there is no branch to compare, so the worktree decides.
export const owns = (repo, claim) => repo.branch ? claim.branch === repo.branch : claim.worktree === repo.root;

const fold = path => process.platform === 'darwin' || process.platform === 'win32' ? path.toLowerCase() : path;
export function covers(claimed, path) {
  return claimed === '' || fold(path) === fold(claimed) || fold(path).startsWith(fold(claimed) + '/');
}

export const describe = claim => 'task "' + claim.task + '" on '
  + (claim.branch ? 'branch ' + claim.branch : 'a detached HEAD') + ' (' + claim.worktree + ')';
