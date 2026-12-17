import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { agents, contents, exists, hash, root, stat } from './paths.mjs';

export const styles = ['caveman'];
export const mergePath = '.agentic/guardrails/hooks-to-merge.json';
export const guardConfig = '.agentic/guardrails/config.json';
export const agentsMergePath = '.agentic/agents-to-merge.md';
const userSection = '## Working with the user';

const isSkill = name => exists(root, 'workflow/' + name + '/SKILL.md');
export const hasStyle = style => styles.includes(style) && isSkill(style);

function load(source, path, label, mode = stat(source).mode & 0o777) {
  return { path, content: readFileSync(source), mode, label };
}

function collect(files, dir, destination, label) {
  if (!stat(dir)?.isDirectory()) throw new Error('Expected directory: ' + dir);
  for (const name of readdirSync(dir).sort()) {
    const source = join(dir, name);
    const path = destination + '/' + name;
    const info = stat(source);
    if (name === '.DS_Store') continue;
    if (name === '.git' || info.isSymbolicLink()) throw new Error('Unexpected entry: ' + source);
    if (info.isDirectory()) collect(files, source, path, label);
    else if (info.isFile()) files.push(load(source, path, label));
    else throw new Error('Unsupported file: ' + source);
  }
}

// Claude Code reserves the name ship and never loads a project skill called that.
function renameShip(content) {
  const text = content.toString('utf8');
  const end = text.indexOf('\n---', 3);
  const header = text.slice(0, end).replace(/^(name:[ \t]*)(["']?)ship\2[ \t]*$/m, '$1deliver');
  if (end < 0 || header === text.slice(0, end)) throw new Error('Expected "name: ship" in workflow/ship/SKILL.md');
  return Buffer.from(header + text.slice(end));
}

function skills(agent, style) {
  const source = join(root, 'workflow');
  if (!stat(source)?.isDirectory()) throw new Error('Expected workflow directory: ' + source);
  const names = readdirSync(source).sort().filter(name => stat(join(source, name)).isDirectory() && isSkill(name));
  const files = [];
  for (const name of names) {
    if (styles.includes(name) && name !== style) continue;
    const installed = agent === 'claude' && name === 'ship' ? 'deliver' : name;
    const folder = agents.get(agent).folder + '/skills/' + installed;
    collect(files, join(source, name), folder, 'Workflow');
    if (installed === name) continue;
    const skill = files.find(file => file.path === folder + '/SKILL.md');
    skill.content = renameShip(skill.content);
  }
  if (!files.length) throw new Error('Missing workflow skills: ' + source);
  return files;
}

function specKit(agent) {
  const source = join(root, 'speckit');
  if (!exists(source, 'LICENSE')) throw new Error('Missing Spec Kit license: ' + join(source, 'LICENSE'));
  const files = [load(join(source, 'LICENSE'), '.specify/LICENSE', 'Spec Kit', 0o644)];
  collect(files, join(source, agent, 'specify'), '.specify', 'Spec Kit');
  collect(files, join(source, agent, 'skills'), agents.get(agent).folder + '/skills', 'Spec Kit');
  return files;
}

function guardScripts() {
  const source = join(root, 'guardrails');
  if (!exists(root, 'guardrails/guard.mjs')) throw new Error('Missing guardrails: ' + source);
  return readdirSync(source).sort()
    .filter(name => name.endsWith('.mjs') && !name.endsWith('.test.mjs') && exists(source, name))
    .map(name => load(join(source, name), '.agentic/guardrails/' + name, 'Guardrails'));
}

// Every value in wanted also appears in actual, so a person's own hooks and settings don't matter.
function covers(actual, wanted) {
  if (Array.isArray(wanted)) return Array.isArray(actual) && wanted.every(item => actual.some(other => covers(other, item)));
  if (typeof wanted !== 'object' || wanted === null) return actual === wanted;
  return typeof actual === 'object' && actual !== null
    && Object.entries(wanted).every(([key, value]) => Object.hasOwn(actual, key) && covers(actual[key], value));
}

function isWired(settings, snippet) {
  try { return covers(JSON.parse(settings.toString('utf8')), JSON.parse(snippet.toString('utf8'))); } catch { return false; }
}

// The agent's hook file belongs to us only while it is absent, identical or unedited. Otherwise offer a snippet to merge.
function hookConfig(target, agent, recorded) {
  const { hooks } = agents.get(agent);
  const source = join(root, 'guardrails', 'hooks.' + agent + '.json');
  const file = load(source, hooks, 'Guardrails', 0o644);
  const actual = contents(target, hooks);
  if (!actual || actual.equals(file.content) || recorded.get(hooks) === hash(actual)) return [file];
  return isWired(actual, file.content) ? [] : [{ ...file, path: mergePath }];
}

// Every file this version wants in the project for the chosen options, except files people own.
export function bundle(target, choice, recorded, withKit) {
  const files = choice.mode === 'workflow' ? skills(choice.agent, choice.style) : [];
  if (withKit) files.push(...specKit(choice.agent));
  if (choice.guardrails) files.push(...guardScripts(), ...hookConfig(target, choice.agent, recorded));
  return files;
}

// An existing .specify folder is ours only when the manifest lists files in it.
export const recordsKit = recorded => [...recorded.keys()].some(path => path.startsWith('.specify/'));

export function printHooks(agent, files) {
  const { hooks } = agents.get(agent);
  const merge = files.some(file => file.path === mergePath);
  if (merge) console.log('MERGE ' + mergePath + ' into ' + hooks);
  if (agent === 'codex' && (merge || files.some(file => file.path === hooks))) {
    console.log('NOTE codex: project hooks run only after you trust them once with /hooks.');
  }
}

// A project's own AGENTS.md stays theirs. Offer the section it lacks as a snippet to merge, as with the hooks.
export function agentsSnippet(target) {
  const own = contents(target, 'AGENTS.md');
  if (!own) return [];
  const template = readFileSync(join(root, 'template', 'AGENTS.md'), 'utf8');
  const start = template.indexOf(userSection);
  if (start < 0) throw new Error('Expected "' + userSection + '" in template/AGENTS.md');
  const section = template.slice(start);
  if (own.toString('utf8').replaceAll('\r\n', '\n').includes(section.trim())) return [];
  return [{ path: agentsMergePath, content: Buffer.from(section), mode: 0o644, label: 'Guidance' }];
}

// Claude Code reads AGENTS.md only when the project has no CLAUDE.md, unless CLAUDE.md imports it.
export function printGuidance(target, agent, files) {
  if (files.some(file => file.path === agentsMergePath)) console.log('MERGE ' + agentsMergePath + ' into AGENTS.md');
  if (agent !== 'claude') return;
  const claude = contents(target, 'CLAUDE.md');
  if (!claude && !exists(target, 'CLAUDE.local.md')) return;
  if (!/^@AGENTS\.md[ \t]*$/m.test(claude?.toString('utf8') ?? '')) {
    console.log('NOTE claude: Claude Code reads CLAUDE.md instead of AGENTS.md in this project. Add the line @AGENTS.md to CLAUDE.md.');
  }
}
