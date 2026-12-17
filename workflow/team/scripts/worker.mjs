// Runs one external worker on one brief, in its own git worktree and branch. Node built-ins only.
// Usage: node worker.mjs <brief.md> [--project <dir>]
// Prints a JSON report. Exit 0: the worker finished and changed only files it may change. Exit 1: anything else.
// The report is a starting point for the lead's own review, never proof that the task is done.
import { spawn, spawnSync } from 'node:child_process';
import { createWriteStream, existsSync, lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

// Workers never change what judges them, what steers agents, dependencies, CI or secrets.
const protectedPaths = [
  /(^|\/)(test|tests|__tests__|spec|specs)\//, /\.(test|spec)\.[^/]+$/, /(^|\/)[^/]*_test\.[^/]+$/, /(^|\/)test_[^/]+\.py$/,
  /(^|\/)(AGENTS|CLAUDE|GEMINI)\.md$/, /^\.(agentic|specify|github|gitlab|circleci|claude|agents|codex|opencode)\//, /^\.gitlab-ci\.yml$/,
  /(^|\/)(package(-lock)?\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|requirements[^/]*\.txt|pyproject\.toml|poetry\.lock|uv\.lock)$/,
  /(^|\/)(go\.(mod|sum)|Cargo\.(toml|lock)|Gemfile(\.lock)?|composer\.(json|lock)|pubspec\.(yaml|lock)|pom\.xml|build\.gradle(\.kts)?)$/,
  /(^|\/)\.env($|\.)/, /(^|\/)opencode\.jsonc?$/,
];

// opencode 1.x: the last matching rule wins. Read and edit inside the worktree, nothing else.
const opencodeRules = {
  '*': 'deny', read: { '*': 'allow', '*.env': 'deny', '*.env.*': 'deny', '*.env.example': 'allow' },
  edit: 'allow', glob: 'allow', grep: 'allow', list: 'allow', external_directory: 'deny',
};

const preamble = 'You are a worker on one task. Edit files in this folder only. Do not change tests, specs, agent instructions, '
  + 'dependencies or CI. Do not run git, push, install anything or use the network. When done, reply with the files you changed, '
  + 'what you ran and anything you were unsure about.\n\n';

class Refused extends Error {}
const refuse = message => { throw new Refused(message); };

function git(cwd, ...args) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) throw new Error('git ' + args[0] + ' failed: ' + (result.stderr || result.error?.message || '').trim());
  return result.stdout.trim();
}

function readTeam(root) {
  let team;
  try { team = JSON.parse(readFileSync(join(root, '.agentic/team.json'), 'utf8')); } catch { team = null; }
  if (!team || typeof team !== 'object') refuse('No valid .agentic/team.json. Set up a team with the team skill first.');
  if (team.workers !== 'external') {
    refuse('team.json sets workers to ' + JSON.stringify(team.workers) + '. This script runs external workers only. The lead starts host workers itself.');
  }
  if (!['opencode', 'codex'].includes(team.cli)) refuse('team.json: cli must be "opencode" or "codex".');
  if (typeof team.model !== 'string' || !/^[\w.:/@+-]{1,200}$/.test(team.model)) refuse('team.json: model must be a model id, such as openrouter/<slug>.');
  if (team.profile !== undefined && !/^[\w.-]{1,64}$/.test(String(team.profile))) refuse('team.json: profile must be a plain Codex profile name.');
  const minutes = team.timeoutMinutes ?? 15;
  if (typeof minutes !== 'number' || !(minutes > 0 && minutes <= 120)) refuse('team.json: timeoutMinutes must be between 0 and 120.');
  return { ...team, minutes };
}

function readBrief(path) {
  const info = lstatSync(path, { throwIfNoEntry: false });
  if (!info?.isFile() || info.size > 64 * 1024) refuse('The brief must be a regular file under 64 KB: ' + path);
  const text = readFileSync(path, 'utf8');
  const named = text.match(/^#\s*Task:\s*(.+)$/m)?.[1] ?? basename(path).replace(/\.[^.]*$/, '');
  const id = named.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  if (!id) refuse('Name the task in the brief, such as "# Task: search-endpoint".');
  return { text, id };
}

function command(team, worktree, id, prompt) {
  if (team.cli === 'opencode') {
    return { args: ['run', '--format', 'json', '--title', 'worker ' + id, '-m', team.model, '--dir', worktree, prompt], input: '' };
  }
  return {
    args: [
      'exec', '--json', '--ephemeral', '--color', 'never', '--sandbox', 'workspace-write',
      '-c', 'sandbox_workspace_write.exclude_tmpdir_env_var=true', '-c', 'sandbox_workspace_write.exclude_slash_tmp=true',
      '-c', 'sandbox_workspace_write.writable_roots=[]', '-c', 'sandbox_workspace_write.network_access=false',
      '-C', worktree, '-m', team.model, ...(team.profile ? ['-p', team.profile] : []), '-',
    ],
    input: prompt,
  };
}

// The worker leads its own process group, so a timeout stops everything it started.
function run(cli, { args, input }, cwd, minutes, log) {
  return new Promise(done => {
    const started = performance.now();
    const env = { ...process.env };
    for (const name of ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'NODE_TEST_CONTEXT']) delete env[name];
    const child = spawn(cli, args, { cwd, env, detached: true, stdio: ['pipe', 'pipe', 'pipe'] });
    const out = createWriteStream(log);
    let stdout = '';
    let timedOut = false;
    const kill = signal => { try { process.kill(-child.pid, signal); } catch { /* Already gone. */ } };
    const timer = setTimeout(() => { timedOut = true; kill('SIGTERM'); setTimeout(() => kill('SIGKILL'), 5000).unref(); }, minutes * 60_000);
    child.stdout.on('data', chunk => { out.write(chunk); if (stdout.length < 4_000_000) stdout += chunk; });
    child.stderr.on('data', chunk => out.write(chunk));
    child.stdin.on('error', () => {});
    child.stdin.end(input);
    child.on('error', error => { clearTimeout(timer); out.end(); done({ status: null, error: error.message, timedOut, stdout, started }); });
    child.on('close', status => { clearTimeout(timer); out.end(); done({ status, timedOut, stdout, started }); });
  });
}

// Codex reports tokens. opencode's JSON events are not documented, so its usage stays unknown.
function tokens(cli, stdout) {
  if (cli !== 'codex') return null;
  const usage = stdout.split('\n').map(line => { try { return JSON.parse(line); } catch { return null; } })
    .findLast(event => event?.type === 'turn.completed')?.usage;
  return usage ? { input: usage.input_tokens ?? 0, cached: usage.cached_input_tokens ?? 0, output: usage.output_tokens ?? 0 } : null;
}

async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { project: { type: 'string' } } });
  if (positionals.length !== 1) refuse('Usage: node worker.mjs <brief.md> [--project <dir>]');
  const root = git(resolve(values.project ?? '.'), 'rev-parse', '--show-toplevel');
  const team = readTeam(root);
  const brief = readBrief(resolve(positionals[0]));
  if (git(root, 'status', '--porcelain', '--untracked-files=no')) {
    refuse('Commit the tests and changes the worker needs first. It starts from the last commit.');
  }
  const base = git(root, 'rev-parse', 'HEAD');
  const branch = 'team/' + brief.id;
  const worktree = join(dirname(root), basename(root) + '-team-' + brief.id);
  if (existsSync(worktree) || git(root, 'branch', '--list', branch)) {
    refuse('The worktree ' + worktree + ' or branch ' + branch + ' already exists. Remove it or rename the task.');
  }
  if (team.cli === 'opencode' && existsSync(join(root, '.opencode'))) {
    refuse('The project has its own .opencode folder, so worker limits cannot be set. Use a codex worker or let the lead do it.');
  }
  git(root, 'worktree', 'add', '--quiet', '-b', branch, worktree, base);

  const config = join(worktree, '.opencode');
  if (team.cli === 'opencode') {
    mkdirSync(config);
    writeFileSync(join(config, 'opencode.json'), JSON.stringify({ model: team.model, small_model: team.model, permission: opencodeRules }, null, 2));
  }
  const reports = join(root, '.agentic/reports');
  mkdirSync(reports, { recursive: true });
  const log = join(reports, 'team-' + brief.id + '.log');
  const result = await run(team.cli, command(team, worktree, brief.id, preamble + brief.text), worktree, team.minutes, log);
  if (team.cli === 'opencode') rmSync(config, { recursive: true, force: true });

  git(worktree, 'add', '--all');
  const changed = git(worktree, 'diff', '--cached', '--name-only', '-z').split('\0').filter(Boolean);
  const blocked = changed.filter(path => protectedPaths.some(pattern => pattern.test(path)));
  if (changed.length) {
    git(worktree, '-c', 'user.name=agentic worker', '-c', 'user.email=worker@agentic.invalid', '-c', 'commit.gpgsign=false', 'commit', '--quiet', '--no-verify', '-m', 'worker: ' + brief.id);
  }
  const status = result.timedOut ? 'timeout' : result.status !== 0 ? 'error' : blocked.length ? 'protected' : changed.length ? 'ok' : 'no-changes';
  const report = {
    status, task: brief.id, cli: team.cli, model: team.model, branch, worktree, base, changed, protected: blocked,
    seconds: Math.round((performance.now() - result.started) / 1000), tokens: tokens(team.cli, result.stdout), log,
    ...(result.error && { error: result.error }),
    review: 'git diff ' + base.slice(0, 12) + '..' + branch,
  };
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = status === 'ok' ? 0 : 1;
}

main().catch(error => {
  console.error(error instanceof Refused ? error.message : 'worker: ' + error.message);
  process.exitCode = 1;
});
