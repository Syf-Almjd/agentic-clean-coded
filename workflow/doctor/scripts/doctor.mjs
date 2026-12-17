// Checks a project's agent setup. Offline and read-only: it never runs a tool or prints file contents.
// Usage: node doctor.mjs [project-root]. Exits 1 when something is broken (FAIL).
import { createHash } from 'node:crypto';
import { accessSync, constants, existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join, relative, resolve, sep } from 'node:path';

const root = realpathSync(resolve(process.argv[2] ?? '.'));
const home = homedir();
const agents = {
  claude: { folder: '.claude', hooks: '.claude/settings.json', personal: ['.claude/skills'] },
  codex: { folder: '.agents', hooks: '.codex/hooks.json', personal: ['.agents/skills', '.codex/skills'] },
  copilot: { folder: '.github', hooks: '.github/hooks/agentic.json', personal: ['.copilot/skills', '.agents/skills', '.claude/skills'] },
};
// Keep in step with "detect" in tools/catalog.json of the source repository.
const tools = {
  impeccable: ['skill:impeccable'], taste: ['skill:design-taste-frontend', 'skill:taste-skill'], 'pro-max': ['skill:ui-ux-pro-max'],
  graphify: ['bin:graphify'], archify: ['skill:archify'], 'diagram-design': ['skill:diagram-design'],
  'claude-mem': ['home:.claude-mem'], headroom: ['bin:headroom'], opencode: ['bin:opencode'], codex: ['bin:codex'],
};
const designLayers = ['impeccable', 'taste', 'pro-max'];
const guardFolder = '.agentic/guardrails/';
const mergeFile = guardFolder + 'hooks-to-merge.json';
const agentsSnippet = '.agentic/agents-to-merge.md';
const oldDays = 14;

let failed = false;
function say(level, id, message) {
  if (level === 'FAIL') failed = true;
  console.log(level + ' ' + id + ': ' + message.replace(/[\x00-\x1f\x7f-\x9f]/g, '?'));
}
const ok = (id, message) => say('OK', id, message);
const warn = (id, message) => say('WARN', id, message);
const fail = (id, message) => say('FAIL', id, message);
const some = list => list.slice(0, 5).join(', ') + (list.length > 5 ? ' and ' + (list.length - 5) + ' more' : '');
const count = (number, noun) => number + ' ' + noun + (number === 1 ? '' : 's');

const info = path => { try { return statSync(path); } catch { return null; } };
const list = path => { try { return readdirSync(path).sort(); } catch { return []; } };
function text(path) {
  try { return info(path)?.isFile() && info(path).size <= 1024 * 1024 ? readFileSync(path, 'utf8').replaceAll('\r\n', '\n') : null; } catch { return null; }
}
function json(path) {
  try { return JSON.parse(text(path)); } catch { return null; }
}
const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const skillsIn = folder => list(folder).filter(name => existsSync(join(folder, name, 'SKILL.md')));

// Manifest paths are untrusted: they must name something inside this project.
function unsafe(path) {
  if (!path || /^[/~]|^[A-Za-z]:|\\|[\x00-\x1f]/.test(path) || path.split('/').some(part => ['', '.', '..'].includes(part))) return true;
  try {
    const target = relative(root, realpathSync(join(root, path)));
    return target === '..' || target.startsWith('..' + sep);
  } catch { return false; }
}

function readManifest() {
  const path = join(root, '.agentic/workplace.json');
  if (!existsSync(path)) {
    warn('manifest', 'no .agentic/workplace.json. Setups without --workflow, or before 0.5, have none, so installed files were not checked');
    return null;
  }
  const manifest = json(path);
  const problem = !isObject(manifest) ? 'is not valid JSON with an object' : !Object.hasOwn(agents, manifest.agent) ? 'names no known agent'
    : !isObject(manifest.files) || !Object.values(manifest.files).every(hash => /^[0-9a-f]{64}$/.test(hash)) ? 'has no valid file list'
    : Object.keys(manifest.files).some(unsafe) ? 'lists a path outside this project' : null;
  if (problem) {
    fail('manifest', '.agentic/workplace.json ' + problem + '. Restore it from Git or run setup again');
    return null;
  }
  ok('manifest', 'version ' + String(manifest.version) + ' for ' + manifest.agent);
  return manifest;
}

function checkFiles(manifest, wired) {
  const { folder, hooks } = agents[manifest.agent];
  const paths = Object.keys(manifest.files);
  const groupOf = path => path.startsWith(folder + '/skills/') ? path.split('/').slice(0, 3).join('/')
    : path.startsWith('.specify/') ? '.specify' : path.startsWith(guardFolder) ? guardFolder : path;
  const groups = new Map();
  let edited = 0;
  let endings = 0;
  for (const path of paths) {
    if (path === mergeFile || path === hooks || path === agentsSnippet) continue; // The guardrails and instructions checks cover these.
    const group = groups.get(groupOf(path)) ?? { missing: [], present: 0 };
    groups.set(groupOf(path), group);
    if (!info(join(root, path))?.isFile()) { group.missing.push(path); continue; }
    group.present++;
    const hash = bytes => createHash('sha256').update(bytes).digest('hex');
    let bytes;
    try { bytes = readFileSync(join(root, path)); } catch { group.missing.push(path); continue; }
    if (hash(bytes) === manifest.files[path]) continue;
    if (hash(Buffer.from(bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1')) === manifest.files[path]) endings++;
    else edited++;
  }
  const removed = [];
  const broken = [];
  for (const [name, { missing, present }] of groups) {
    if (!missing.length) continue;
    const optional = name === guardFolder ? !wired : name !== missing[0] && !present;
    if (optional) removed.push(name); else broken.push(...missing);
  }
  if (broken.length) fail('files', count(broken.length, 'installed file') + ' missing: ' + some(broken) + '. Restore from Git or run setup again');
  if (removed.length) warn('files', some(removed) + ' deleted. Removed on purpose? Setup restores it');
  if (endings > paths.length / 2) warn('line-endings', count(endings, 'installed file') + ' differ only in line endings (CRLF). Add "* text=auto eol=lf" to .gitattributes, or updates treat them as edited');
  else edited += endings;
  if (!broken.length && !removed.length) ok('files', count(paths.length, 'installed file') + ' present, ' + edited + ' edited here');
}

function checkContext() {
  const path = join(root, '.agentic/context.md');
  const body = text(path);
  if (body === null) return fail('context', '.agentic/context.md is missing or unreadable. Run setup again to create it');
  const problems = [];
  if (/\{\{[^{}\n]*\}\}/.test(body)) problems.push('has an unfilled {{placeholder}}');
  if (/^- (Entry points and tests by area|Compatibility promises and ownership boundaries|Verified check commands and their working directories)$/m.test(body)) {
    problems.push('still has template notes. Replace them with facts about this project');
  }
  const gone = new Set();
  const clean = target => target.replace(/[#?].*$/, '').replace(/(:\d+)+(-\d+)?$/, '');
  const missing = (target, bases) => {
    const found = bases.map(base => resolve(base, target));
    return found.every(file => !relative(root, file).startsWith('..')) && !found.some(existsSync);
  };
  for (const [, target] of body.matchAll(/\]\(<?([^)\s>]+)[^)]*\)/g)) {
    let link = clean(target);
    try { link = decodeURIComponent(link); } catch { /* Use it as written. */ }
    if (link && !/^([a-z][a-z\d+.-]*:|\/)/i.test(link) && missing(link, [join(root, '.agentic')])) gone.add(link);
  }
  // Only code spans that look like project paths: a known top folder, an extension or a trailing slash.
  for (const [, code] of body.matchAll(/`([^`\n]+)`/g)) {
    const item = clean(code);
    if (!/^[\w.@()[\]+-]+(\/[\w.@()[\]+-]+)*\/?$/.test(item) || !item.includes('/') || /^[\w-]+(\.[\w-]+)*\.(com|org|net|io|dev|app)\//.test(item)) continue;
    const looksLocal = item.endsWith('/') || /\.\w{1,10}$/.test(item) || existsSync(join(root, item.split('/')[0]));
    if (looksLocal && !item.startsWith('@') && missing(item, [root, join(root, '.agentic')])) gone.add(item);
  }
  for (const [, line] of body.matchAll(/^- Root files include (.*)$/gm)) {
    for (const [, name] of line.matchAll(/`([\w.-]+)`/g)) if (!existsSync(join(root, name))) gone.add(name);
  }
  if (gone.size) problems.push('mentions paths that do not exist: ' + some([...gone]));
  for (const problem of problems) warn('context', '.agentic/context.md ' + problem);
  if (!problems.length) ok('context', '.agentic/context.md is filled in and its paths exist');
}

// A project's own AGENTS.md needs the user section, and Claude Code reads it only through CLAUDE.md when one exists.
function checkInstructions(manifest) {
  const agentsFile = text(join(root, 'AGENTS.md'));
  const problems = [];
  if (existsSync(join(root, agentsSnippet))) problems.push(agentsSnippet + ' is waiting. Add its section to AGENTS.md, replacing an older one, then delete it');
  else if (agentsFile !== null && !/^## Working with the user\s*$/m.test(agentsFile)) problems.push('AGENTS.md has no "Working with the user" section. Get it with update-brain, or run setup again for a snippet');
  const claude = text(join(root, 'CLAUDE.md'));
  const usesClaude = manifest ? manifest.agent === 'claude' : existsSync(join(root, '.claude'));
  if (usesClaude && agentsFile !== null && (claude !== null || existsSync(join(root, 'CLAUDE.local.md'))) && !/^@AGENTS\.md[ \t]*$/m.test(claude ?? '')) {
    problems.push('Claude Code reads CLAUDE.md instead of AGENTS.md here. Add the line @AGENTS.md to CLAUDE.md');
  }
  for (const problem of problems) warn('instructions', problem);
  if (!problems.length) ok('instructions', 'the agent loads AGENTS.md with the user section');
}

function frontmatterProblem(folder, name) {
  const block = /^\uFEFF?---[ \t]*\n([\s\S]*?)\n---[ \t]*(\n|$)/.exec(text(join(folder, name, 'SKILL.md')) ?? '')?.[1];
  if (block === undefined) return 'has no frontmatter';
  const field = key => {
    const match = new RegExp('^' + key + ':[ \\t]*(.*(?:\\n[ \\t]+.*)*)', 'm').exec(block);
    return match?.[1].replace(/^[>|][+-]?\d?[ \t]*(?=\n|$)/, '').trim().replace(/^(["'])([\s\S]*)\1$/, '$2').trim() ?? '';
  };
  if (field('name') !== name) return 'has a name that does not match its folder';
  return field('description') ? null : 'has no description';
}

function checkSkills(agent) {
  const folders = (agent ? [agents[agent].folder] : ['.claude', '.agents', '.github']).map(folder => folder + '/skills');
  const bad = [];
  const names = new Set();
  for (const folder of folders) {
    for (const name of list(join(root, folder))) {
      if (!name.startsWith('.') && !existsSync(join(root, folder, name))) bad.push(folder + '/' + name + ' is a broken link');
    }
    for (const name of skillsIn(join(root, folder))) {
      names.add(name);
      const problem = frontmatterProblem(join(root, folder), name);
      if (problem) bad.push(folder + '/' + name + ' ' + problem);
    }
  }
  if (bad.length) fail('skills', some(bad) + '. The agent may not load it'); else ok('skills', count(names.size, 'skill') + ' with valid frontmatter');
  return names;
}

const commandsIn = folder => list(folder).filter(name => name.endsWith('.md')).map(name => name.slice(0, -3));

function checkConflicts(agent, names) {
  const problems = [];
  const personal = [...new Set((agent ? [agent] : Object.keys(agents)).flatMap(name => agents[name].personal))];
  const sources = personal.map(folder => ['~/' + folder, skillsIn(join(home, folder))]);
  if (agent !== 'codex' && agent !== 'copilot') {
    sources.push(['~/.claude/commands', commandsIn(join(home, '.claude/commands'))], ['.claude/commands', commandsIn(join(root, '.claude/commands'))]);
  }
  for (const [place, found] of sources) {
    const same = found.filter(name => names.has(name));
    const effect = place === '~/.claude/skills' ? 'Claude Code uses the personal one' : 'Rename or remove one';
    if (same.length) problems.push(some(same) + ' also in ' + place + '. ' + effect);
  }
  for (const problem of problems) warn('conflicts', problem);
  if (existsSync(join(root, '.claude/skills/ship/SKILL.md')) && agent !== 'codex' && agent !== 'copilot') {
    warn('reserved', '.claude/skills/ship never loads because Claude Code reserves that name. Use deliver');
  }
  if (!problems.length) ok('conflicts', 'no other skill or command uses the same name');
  return new Set([...names, ...personal.flatMap(folder => skillsIn(join(home, folder)))]);
}

function detected(checks, skills) {
  return checks.filter(check => {
    const [kind, name] = check.split(':');
    if (kind === 'skill') return skills.has(name);
    if (kind === 'home') return existsSync(join(home, name));
    return (process.env.PATH ?? '').split(delimiter).filter(Boolean).some(dir => {
      try { accessSync(join(dir, name), constants.X_OK); return info(join(dir, name)).isFile(); } catch { return false; }
    });
  }).map(check => check.split(':')[1]);
}

function checkTools(manifest, skills) {
  const layers = designLayers.map(name => detected(tools[name], skills)).filter(found => found.length);
  if (layers.length > 1) warn('design', layers.map(found => found.join(' and ')).join(', ') + ' give conflicting design rules. Pick one and remove the others');
  else ok('design', layers.length ? 'one design layer: ' + layers[0].join(' and ') : 'no design layer');
  const chosen = isObject(manifest?.tools) ? Object.values(manifest.tools).filter(name => typeof name === 'string') : [];
  const absent = chosen.filter(name => !Object.hasOwn(tools, name) || !detected(tools[name], skills).length);
  for (const name of absent) warn('tools', name + ' was chosen at setup but not found here. Install it or drop the choice');
  if (chosen.length && !absent.length) ok('tools', 'found ' + chosen.join(', '));
}

// Which guardrail scripts the project's hook files call.
function wiredScripts(agent) {
  const files = agent ? [agents[agent].hooks] : Object.values(agents).map(item => item.hooks);
  if (files.includes('.claude/settings.json')) files.push('.claude/settings.local.json');
  const found = files.filter(file => existsSync(join(root, file)));
  const configs = found.map(file => json(join(root, file)));
  const commands = JSON.stringify(configs.map(config => config?.hooks ?? null));
  return {
    file: files[0], damaged: found.filter((_, i) => !isObject(configs[i])),
    disabled: configs.some(config => config?.disableAllHooks === true),
    scripts: ['guard.mjs', 'stop.mjs'].filter(name => commands.includes('guardrails/' + name)),
  };
}

function checkGuardrails(manifest, wiring) {
  const scripts = list(join(root, guardFolder)).filter(name => name.endsWith('.mjs'));
  if (wiring.damaged.length) fail('hooks', wiring.damaged.join(', ') + ' is not valid JSON, so its hooks do not run');
  if (!scripts.length && !wiring.scripts.length) {
    // Recorded scripts that are gone are already reported by the files check.
    const recorded = Object.keys(manifest?.files ?? {}).some(path => path.startsWith(guardFolder));
    if (!recorded) ok('guardrails', 'not installed (optional)');
    return;
  }
  const merge = existsSync(join(root, mergeFile));
  const lost = wiring.scripts.filter(name => !scripts.includes(name) && !manifest?.files[guardFolder + name]);
  if (lost.length) fail('guardrails', 'the hooks call missing scripts: ' + lost.join(', '));
  if (wiring.disabled) fail('hooks', 'disableAllHooks is set, so the guardrails do not run');
  else if (wiring.scripts.length < 2 && !wiring.damaged.length) {
    fail('hooks', 'the guardrails are installed but not fully wired in ' + wiring.file + '. ' + (merge ? 'Merge ' + mergeFile + ' into it' : 'Run setup with --guardrails again'));
  } else if (merge) warn('hooks', mergeFile + ' is left over. Check that its hooks are in ' + wiring.file + ', then delete it');
  else if (!wiring.damaged.length) ok('hooks', 'guard and stop hooks are wired' + (wiring.file.startsWith('.codex') ? '. Codex runs them only after you trust them with /hooks' : ''));
  const path = join(root, guardFolder, 'config.json');
  const config = json(path);
  if (existsSync(path) && !isObject(config)) fail('test-command', guardFolder + 'config.json is not valid JSON, so defaults apply');
  else if (typeof config?.test !== 'string' || !config.test.trim()) warn('test-command', 'no test command in ' + guardFolder + 'config.json, so the stop hook checks nothing');
  else ok('test-command', 'the stop hook has a test command');
}

function checkRecords() {
  const lines = ['.agentic/lessons.md', 'docs/lessons.md'].flatMap(path => (text(join(root, path)) ?? '').split('\n'));
  const repeated = lines.filter(line => /^\s*[-*] /.test(line) && Number(/\(seen: ?(\d+)\)/i.exec(line)?.[1]) >= 3).length;
  if (repeated) warn('lessons', count(repeated, 'lesson') + ' seen 3 or more times. Turn each into a test, lint rule or project rule');
  else ok('lessons', 'none waiting to become a rule');
  const old = (folder, pattern) => list(join(root, folder)).filter(name => {
    if (!pattern.test(name)) return false;
    const stamp = /(\d{4})(\d\d)(\d\d)T\d{6}Z/.exec(name);
    const time = stamp ? Date.UTC(stamp[1], stamp[2] - 1, stamp[3]) : info(join(root, folder, name))?.mtimeMs;
    return Date.now() - time > oldDays * 86_400_000;
  });
  const reports = old('.agentic/reports', /^sleep-eval-.*\.md$/);
  if (reports.length) warn('reports', count(reports.length, 'sleep-eval report') + ' older than ' + oldDays + ' days. Answer their proposals or delete them');
  else ok('reports', 'no old sleep-eval reports');
  const handoffs = old('.agentic/handoffs', /^[^_].*\.md$/);
  if (handoffs.length) warn('handoffs', some(handoffs) + ' older than ' + oldDays + ' days. Delete handoffs of merged work');
  else ok('handoffs', 'no old handoffs');
}

const manifest = readManifest();
const wiring = wiredScripts(manifest?.agent);
if (manifest) checkFiles(manifest, wiring.scripts.length > 0);
checkContext();
checkInstructions(manifest);
checkTools(manifest, checkConflicts(manifest?.agent, checkSkills(manifest?.agent)));
checkGuardrails(manifest, wiring);
checkRecords();
process.exitCode = failed ? 1 : 0;
