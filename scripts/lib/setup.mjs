import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { apply } from './apply.mjs';
import { agentsMergePath, agentsSnippet, bundle, guardConfig, printGuidance, printHooks, recordsKit } from './bundle.mjs';
import { printTools } from './catalog.mjs';
import { hints } from './hints.mjs';
import { currentVersion, manifestChange, readManifest } from './manifest.mjs';
import { contents, exists, hash, root } from './paths.mjs';

// Goes in context.md because people own that file. Deleting the line there never blocks an update.
const creditLine = '\nSet up with [agentic-clean-coded](https://github.com/Syf-Almjd/agentic-clean-coded).\n';

// Earlier choices stay unless this run gives a new value.
function combine(old, options) {
  if (!old) return options;
  if (old.agent !== options.agent) {
    throw new Error('This project is already set up for ' + old.agent + '. A project has one agent per manifest. No files changed.');
  }
  if (old.version !== currentVersion()) {
    throw new Error('This project uses version ' + old.version + ' and this checkout is ' + currentVersion()
      + '. Run scripts/adopt.sh <existing-dir> --update first. No files changed.');
  }
  for (const [category, name] of Object.entries(options.tools)) {
    const previous = Object.hasOwn(old.tools, category) ? old.tools[category] : name;
    if (previous !== name) console.log('NOTE ' + previous + ': replaced by ' + name + '. Uninstall it to keep one ' + category + ' tool.');
  }
  return {
    ...old,
    mode: old.mode === 'workflow' ? old.mode : options.mode,
    guardrails: old.guardrails || options.guardrails,
    style: options.style ?? old.style,
    tools: { ...old.tools, ...options.tools },
  };
}

// Returns the files to create. Records identical ones, keeps edits to our own files and stops on anything else.
function pending(target, files, recorded) {
  const conflicts = [];
  const missing = files.filter(file => {
    const actual = contents(target, file.path);
    if (actual && !actual.equals(file.content)) {
      if (recorded.has(file.path)) console.log('SKIP ' + file.path + ' (differs, kept)');
      else conflicts.push(file.label + ' conflict: ' + file.path);
      return false;
    }
    if (actual) console.log('SKIP ' + file.path + ' (identical)');
    recorded.set(file.path, hash(file.content));
    return !actual;
  });
  if (conflicts.length) {
    throw new Error([...conflicts, 'No files changed. See docs/updating.md in the template for how to resolve these.'].join('\n'));
  }
  return missing;
}

function guidance(target, recorded, credit) {
  const files = [];
  for (const path of ['AGENTS.md', '.agentic/context.md']) {
    if (exists(target, path)) {
      console.log('SKIP ' + path + ' (exists)');
      if (path === 'AGENTS.md') console.log('Link .agentic/context.md from your existing instructions if needed.');
      continue;
    }
    const source = readFileSync(join(root, 'template', path), 'utf8');
    const content = Buffer.from(path === 'AGENTS.md' ? source : source.replace('{{PROJECT_HINTS}}', () => hints(target))
      + (credit ? creditLine : ''));
    if (path === 'AGENTS.md') recorded.set(path, hash(content));
    files.push({ path, content });
  }
  if (recorded.has('AGENTS.md')) return files;
  for (const snippet of agentsSnippet(target)) {
    if (exists(target, agentsMergePath)) console.log('SKIP ' + agentsMergePath + ' (exists)');
    else files.push(snippet);
    recorded.set(snippet.path, hash(snippet.content));
  }
  return files;
}

// People own this file, so create it once and never record it.
function guardSettings(target) {
  if (!exists(target, guardConfig)) return [{ path: guardConfig, content: readFileSync(join(root, 'guardrails', 'config.json')) }];
  console.log('SKIP ' + guardConfig + ' (exists)');
  return [];
}

// Plan everything first, so any problem stops the run before the first write.
export function setup(target, options, catalog, { dryRun, credit }) {
  const { agent } = options;
  const old = agent && readManifest(target);
  const choice = agent && combine(old?.data, options);
  const recorded = new Map(Object.entries(old?.data.files ?? {}));
  const changes = [];
  let wanted = [];
  if (agent) {
    const withKit = !exists(target, '.specify', true) || recordsKit(recorded);
    if (!withKit) console.log('SKIP .specify already exists. Manage integrations with your existing Spec Kit installation.');
    wanted = bundle(target, choice, recorded, withKit);
    changes.push(...pending(target, wanted, recorded));
    if (choice.guardrails) changes.push(...guardSettings(target));
  }
  changes.push(...guidance(target, recorded, credit));
  const files = changes.map(file => ({ mode: 0o666, ...file, action: 'create' }));
  const manifest = agent && manifestChange(old, choice, recorded);
  if (manifest) files.push(manifest);
  for (const file of files) console.log(file.action.toUpperCase() + ' ' + file.path);
  printGuidance(target, agent, files);
  if (choice?.guardrails) printHooks(agent, wanted);
  if (agent) printTools(catalog, agent, options.tools);
  if (dryRun) return console.log('Dry run. No project files changed.');
  apply(target, files);
  const created = files.filter(file => file.action === 'create').length;
  console.log('Created ' + created + ' files. Review .agentic/context.md and confirm project commands.');
}
