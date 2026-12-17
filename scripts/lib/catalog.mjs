import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { agents, root } from './paths.mjs';

export function loadCatalog() {
  return JSON.parse(readFileSync(join(root, 'tools', 'catalog.json'), 'utf8'));
}

function find(catalog, category, name) {
  return Object.hasOwn(catalog, category) && Object.hasOwn(catalog[category], name) ? catalog[category][name] : undefined;
}

function command(tool, agent) {
  const install = typeof tool.install === 'string' ? tool.install : tool.install[agent];
  return install?.replaceAll('{skills}', () => agents.get(agent).folder + '/skills');
}

export function checkChoice(catalog, agent, category, name) {
  const choices = Object.keys(catalog[category]).filter(key => command(catalog[category][key], agent));
  if (!choices.includes(name)) {
    throw new Error('Unknown --' + category + ' value: ' + JSON.stringify(name) + '. Choose one of: ' + choices.join(', '));
  }
}

// Print the commands for a person to run. The installer never runs or downloads these tools.
export function printTools(catalog, agent, tools) {
  for (const [category, name] of Object.entries(tools)) {
    const tool = find(catalog, category, name);
    const install = tool && command(tool, agent);
    if (!install) {
      console.log('NOTE ' + name + ': no longer offered for ' + agent + ' under ' + category + '. Your choice stays recorded.');
      continue;
    }
    console.log('NEXT ' + name + ' ' + tool.version + ': ' + install);
    if (tool.notes) console.log('NOTE ' + name + ': ' + tool.notes);
  }
}
