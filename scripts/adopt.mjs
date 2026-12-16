import { spawnSync } from 'node:child_process';
import {
  lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync,
  rmdirSync, rmSync, unlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const usage = 'Usage: scripts/adopt.sh <existing-dir> [--dry-run] [--workflow codex|claude|copilot | --integration codex|claude|copilot]';
const agents = new Map([['codex', '.agents'], ['claude', '.claude'], ['copilot', '.github']]);

function stat(path) {
  return lstatSync(path, { throwIfNoEntry: false });
}

// Use known markers only. Never interpolate shell bodies or arbitrary manifest values.
function hints(target) {
  const commands = [];
  const markers = [
    'package.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock', 'bun.lockb', 'package-lock.json',
    'pyproject.toml', 'requirements.txt', 'go.mod', 'Cargo.toml', 'pom.xml', 'build.gradle',
    'build.gradle.kts', 'Gemfile', 'composer.json', 'pubspec.yaml', 'Package.swift', 'Makefile',
  ].filter(name => stat(join(target, name))?.isFile());
  if (markers.includes('package.json')) {
    const manifest = join(target, 'package.json');
    if (stat(manifest).size <= 1024 * 1024) {
      try {
        const { scripts } = JSON.parse(readFileSync(manifest, 'utf8'));
        const manager = markers.includes('pnpm-lock.yaml') ? 'pnpm'
          : markers.includes('yarn.lock') ? 'yarn'
          : markers.some(name => name.startsWith('bun.lock')) ? 'bun' : 'npm';
        for (const name of ['test', 'lint', 'typecheck', 'build']) {
          if (typeof scripts?.[name] === 'string') {
            commands.push(manager === 'npm' && name === 'test' ? 'npm test' : manager + ' run ' + name);
          }
        }
      } catch {
        console.warn('Could not parse package.json. Check scripts manually.');
      }
    }
  }
  if (markers.includes('go.mod')) commands.push('go test ./...');
  if (markers.includes('Cargo.toml')) commands.push('cargo test');
  const list = items => items.map(item => '`' + item + '`').join(', ');
  return [
    markers.length ? '- Root files include ' + list(markers) + '.' : '- Identify the project root and build tools.',
    commands.length ? '- Verify before running ' + list(commands) + '.' : '- Find verification commands in the project docs or CI.',
  ].join('\n');
}

function collect(files, dir, destination) {
  if (!stat(dir)?.isDirectory()) throw new Error('Expected directory: ' + dir);
  for (const name of readdirSync(dir)) {
    const source = join(dir, name);
    const path = join(destination, name);
    const info = stat(source);
    if (name === '.git' || info.isSymbolicLink()) throw new Error('Unexpected entry: ' + source);
    if (info.isDirectory()) collect(files, source, path);
    else if (info.isFile()) files.push({ path, source, mode: info.mode & 0o777 });
    else throw new Error('Unsupported file: ' + source);
  }
}

function planWorkflow(target, agent) {
  const source = join(root, 'workflow');
  if (!stat(source)?.isDirectory()) throw new Error('Expected workflow directory: ' + source);
  const files = [];
  for (const name of ['start', 'research', 'plan', 'build', 'review', 'ship', 'sleep-eval']) {
    if (!exists(source, join(name, 'SKILL.md'))) throw new Error('Missing workflow skill: ' + name);
    collect(files, join(source, name), join(agents.get(agent), 'skills', name));
  }
  return files.filter(file => {
    if (!exists(target, file.path)) return true;
    const dest = join(target, file.path);
    if (stat(dest).size !== stat(file.source).size || !readFileSync(dest).equals(readFileSync(file.source))) {
      throw new Error('Workflow conflict: ' + file.path);
    }
    console.log('SKIP ' + file.path + ' (identical)');
    return false;
  });
}

function generateKit(stage, integration) {
  const result = spawnSync('specify', [
    'init', '--here', '--integration', integration, '--non-interactive', '--ignore-agent-tools',
  ], { cwd: stage, encoding: 'utf8', timeout: 90000, stdio: ['ignore', 'pipe', 'pipe'] });
  if (result.error?.code === 'ENOENT') {
    throw new Error('Install GitHub Spec Kit (specify CLI) on PATH or omit --integration.');
  }
  if (result.error || result.status !== 0) {
    throw new Error('specify init failed. ' + (result.error?.message || result.stderr || result.stdout));
  }
  const files = [];
  collect(files, join(stage, '.specify'), '.specify');
  if (!files.length) throw new Error('Empty Spec Kit output. Check the installed specify version.');
  const agent = join(stage, agents.get(integration));
  if (!stat(agent)?.isDirectory()) throw new Error('Missing Spec Kit integration for ' + integration);
  const skills = join(agent, 'skills');
  if (!stat(skills)?.isDirectory()) throw new Error('Expected Spec Kit skills directory.');
  for (const name of readdirSync(skills)) {
    if (name.startsWith('speckit-')) collect(files, join(skills, name), join(agents.get(integration), 'skills', name));
  }
  if (!files.some(file => file.path.startsWith(agents.get(integration) + sep))) {
    throw new Error('Missing Spec Kit skills. Check the installed specify version.');
  }
  return files;
}

// Check every ancestor before creating anything. Existing user files always win.
function exists(target, path, directory = false) {
  let current = target;
  for (const part of path.split(sep)) {
    current = join(current, part);
    const info = stat(current);
    if (!info) return false;
    if (info.isSymbolicLink()) throw new Error('Refusing symlink: ' + current);
    if (current !== join(target, path) || directory) {
      if (!info.isDirectory()) throw new Error('Expected directory: ' + current);
    } else if (!info.isFile()) {
      throw new Error('Expected regular file: ' + current);
    }
  }
  return true;
}

function apply(target, files) {
  const created = [];
  const dirs = [];
  try {
    for (const file of files) {
      const dest = join(target, file.path);
      let dir = target;
      for (const part of file.path.split(sep).slice(0, -1)) {
        dir = join(dir, part);
        if (!stat(dir)) {
          mkdirSync(dir);
          dirs.push(dir);
        } else if (!stat(dir).isDirectory()) throw new Error('Expected directory: ' + dir);
      }
      writeFileSync(dest, file.content ?? readFileSync(file.source), { flag: 'wx', mode: file.mode });
      created.push(dest);
    }
  } catch (error) {
    for (const file of created) unlinkSync(file);
    for (const dir of dirs.reverse()) {
      try { rmdirSync(dir); } catch { /* Leave non-empty directories alone. */ }
    }
    throw error;
  }
}

function main() {
  const { values, positionals } = parseArgs({ options: {
    'dry-run': { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
    integration: { type: 'string' }, workflow: { type: 'string' },
  }, allowPositionals: true });
  if (values.help) return console.log(usage);
  const { integration, workflow } = values;
  const modes = [integration, workflow].filter(mode => mode !== undefined);
  if (positionals.length !== 1 || !positionals[0] || modes.length > 1 || modes.some(mode => !agents.has(mode))) {
    throw new Error(usage);
  }
  const input = resolve(positionals[0]);
  if (stat(input)?.isSymbolicLink()) throw new Error('Refusing symlink target: ' + input);
  if (!stat(input)?.isDirectory()) throw new Error('Target directory does not exist: ' + input);
  const target = realpathSync(input);
  if (target === realpathSync(root)) throw new Error('Refusing to adopt the template repository itself.');
  const files = workflow ? planWorkflow(target, workflow) : [];
  let stage;
  try {
    if (integration) {
      if (exists(target, '.specify', true)) {
        console.log('SKIP .specify already exists. Manage integrations with your existing Spec Kit installation.');
      } else {
        stage = mkdtempSync(join(tmpdir(), 'agentic-'));
        for (const file of generateKit(stage, integration)) {
          if (exists(target, file.path)) throw new Error('Spec Kit conflict: ' + file.path);
          files.push(file);
        }
      }
    }
    for (const path of ['AGENTS.md', join('.agentic', 'context.md')]) {
      if (exists(target, path)) {
        console.log('SKIP ' + path + ' (exists)');
        if (path === 'AGENTS.md') console.log('Link .agentic/context.md from your existing instructions if needed.');
        continue;
      }
      const source = readFileSync(join(root, 'template', path), 'utf8');
      files.push({ path, content: path === 'AGENTS.md' ? source : source.replace('{{PROJECT_HINTS}}', () => hints(target)) });
    }
    for (const file of files) console.log('CREATE ' + file.path);
    if (values['dry-run']) console.log('Dry run. No project files changed.');
    else {
      apply(target, files);
      console.log('Created ' + files.length + ' files. Review .agentic/context.md and confirm project commands.');
    }
  } finally {
    if (stage) rmSync(stage, { recursive: true, force: true });
  }
}

try { main(); } catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
