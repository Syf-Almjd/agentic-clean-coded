import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { hasStyle, styles } from './lib/bundle.mjs';
import { checkChoice, loadCatalog } from './lib/catalog.mjs';
import { agents, root, stat } from './lib/paths.mjs';
import { setup } from './lib/setup.mjs';
import { update } from './lib/update.mjs';

function usageText(catalog) {
  const names = [...agents.keys()].join('|');
  const tools = Object.entries(catalog).map(([category, choices]) => '[--' + category + ' ' + Object.keys(choices).join('|') + ']');
  return [
    'Usage: scripts/adopt.sh <existing-dir> [--dry-run] [--workflow ' + names + ' | --integration ' + names + '] [--no-credit]',
    '       scripts/adopt.sh <existing-dir> --update [--dry-run]',
    'With --workflow: [--guardrails] [--style ' + styles.join('|') + '] ' + tools.join(' '),
  ].join('\n');
}

function readArgs(catalog, usage) {
  const string = { type: 'string' };
  const boolean = { type: 'boolean' };
  const { values, positionals, tokens } = parseArgs({ tokens: true, allowPositionals: true, options: {
    'dry-run': boolean, help: { ...boolean, short: 'h' }, update: boolean, guardrails: boolean, 'no-credit': boolean,
    integration: string, workflow: string, style: string,
    ...Object.fromEntries(Object.keys(catalog).map(category => [category, string])),
  } });
  const given = tokens.filter(token => token.kind === 'option' && token.value !== undefined).map(token => token.name);
  const repeated = given.find((name, index) => given.indexOf(name) !== index);
  if (repeated && !values.help) throw new Error('Give --' + repeated + ' only once.\n' + usage);
  return { values, positionals };
}

// Check the chosen mode and extras against the bundle and the catalog.
function readOptions(values, catalog, usage) {
  const { integration, workflow, style } = values;
  const modes = [integration, workflow].filter(mode => mode !== undefined);
  if (modes.length > 1 || modes.some(mode => !agents.has(mode))) throw new Error(usage);
  const tools = Object.fromEntries(Object.keys(catalog).filter(name => values[name] !== undefined).map(name => [name, values[name]]));
  const extra = ['guardrails', 'style', ...Object.keys(tools)].find(name => values[name] !== undefined);
  if (extra && !workflow) throw new Error('--' + extra + ' needs --workflow.\n' + usage);
  if (style !== undefined && !styles.includes(style)) {
    throw new Error('Unknown --style value: ' + JSON.stringify(style) + '. Choose one of: ' + styles.join(', '));
  }
  if (style && !hasStyle(style)) throw new Error('Missing workflow skill: ' + style);
  for (const [category, name] of Object.entries(tools)) checkChoice(catalog, workflow, category, name);
  return {
    agent: modes[0], mode: workflow ? 'workflow' : 'integration',
    guardrails: values.guardrails ?? false, style: style ?? null, tools,
  };
}

function projectRoot(path) {
  const input = resolve(path);
  if (stat(input)?.isSymbolicLink()) throw new Error('Refusing symlink target: ' + input);
  if (!stat(input)?.isDirectory()) throw new Error('Target directory does not exist: ' + input);
  const target = realpathSync(input);
  if (target === realpathSync(root)) throw new Error('Refusing to adopt the template repository itself.');
  return target;
}

function main() {
  const catalog = loadCatalog();
  const usage = usageText(catalog);
  const { values, positionals } = readArgs(catalog, usage);
  if (values.help) return console.log(usage);
  if (positionals.length !== 1 || !positionals[0]) throw new Error(usage);
  const dryRun = values['dry-run'] ?? false;
  if (values.update) {
    const others = Object.keys(values).filter(name => !['update', 'dry-run'].includes(name));
    if (others.length) throw new Error('--update uses your earlier choices. Combine it only with --dry-run.\n' + usage);
    return update(projectRoot(positionals[0]), catalog, dryRun);
  }
  const options = readOptions(values, catalog, usage);
  setup(projectRoot(positionals[0]), options, catalog, { dryRun, credit: !values['no-credit'] });
}

try { main(); } catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
