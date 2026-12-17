import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { apply } from './apply.mjs';
import { agentsMergePath, agentsSnippet, bundle, hasStyle, mergePath, printGuidance, printHooks, recordsKit } from './bundle.mjs';
import { printTools } from './catalog.mjs';
import { currentVersion, manifestChange, manifestPath, readManifest } from './manifest.mjs';
import { contents, hash, root } from './paths.mjs';

function wantedFiles(target, choice, recorded) {
  const files = bundle(target, choice, recorded, recordsKit(recorded));
  // Without a record, AGENTS.md is the project's own file.
  if (recorded.has('AGENTS.md')) {
    files.push({ path: 'AGENTS.md', content: readFileSync(join(root, 'template', 'AGENTS.md')), mode: 0o644 });
  } else files.push(...agentsSnippet(target));
  return files;
}

// Compare the project, its recorded hashes and this version. Anything the project changed stays as it is.
function compare(target, wanted, recorded) {
  const changes = [];
  const keep = (path, reason) => console.log('KEEP ' + path + ' (' + reason + ')');
  const change = (action, file) => {
    console.log(action.toUpperCase() + ' ' + file.path);
    changes.push({ ...file, action });
  };
  for (const file of wanted) {
    const before = recorded.get(file.path);
    const actual = contents(target, file.path);
    const next = hash(file.content);
    if (!actual && before) {
      keep(file.path, 'deleted locally');
      continue;
    }
    if (!actual) change('create', file);
    else if (hash(actual) !== next) {
      if (hash(actual) !== before) {
        keep(file.path, before ? 'edited locally' : 'not ours');
        continue;
      }
      change('update', { ...file, before });
    }
    recorded.set(file.path, next);
  }
  const paths = new Set(wanted.map(file => file.path));
  const folded = new Set(wanted.map(file => file.path.toLowerCase()));
  for (const [path, before] of [...recorded]) {
    if (paths.has(path)) continue;
    const actual = contents(target, path);
    if (actual && hash(actual) !== before) {
      keep(path, 'edited locally');
      continue;
    }
    recorded.delete(path);
    // A rename that only changes case can be the same file on disk, so never delete it.
    if (actual && !folded.has(path.toLowerCase())) change('remove', { path, before });
  }
  return changes;
}

export function update(target, catalog, dryRun) {
  const old = readManifest(target);
  if (!old) {
    throw new Error('No ' + manifestPath + ' in this project. Run setup first: scripts/adopt.sh <existing-dir> --workflow codex|claude|copilot');
  }
  const { agent, style, tools, version } = old.data;
  const recorded = new Map(Object.entries(old.data.files));
  if (style && !hasStyle(style)) console.log('NOTE ' + style + ': this version has no such style. Your choice stays recorded.');
  const wanted = wantedFiles(target, old.data, recorded);
  // People delete a snippet after merging it. Offer it again only when it changed.
  for (const path of [mergePath, agentsMergePath]) {
    const snippet = wanted.find(file => file.path === path);
    if (snippet && !contents(target, path) && recorded.get(path) !== hash(snippet.content)) recorded.delete(path);
  }

  const changes = compare(target, wanted, recorded);
  const manifest = manifestChange(old, old.data, recorded);
  if (!changes.length && !manifest) return console.log('Already up to date.');
  if (version !== currentVersion()) console.log('VERSION ' + version + ' -> ' + currentVersion());
  printGuidance(target, agent, changes.filter(file => file.action !== 'remove'));
  printHooks(agent, changes.filter(file => file.action !== 'remove'));
  printTools(catalog, agent, tools);
  if (dryRun) return console.log('Dry run. No project files changed.');
  apply(target, manifest ? [...changes, manifest] : changes);
  console.log('Updated ' + changes.length + ' files. Review the diff before you commit it.');
}
