// Regenerates speckit/<agent>/ from the official Specify CLI on PATH. Run with make speckit.
import { spawnSync } from 'node:child_process';
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const bundle = fileURLToPath(new URL('../speckit/', import.meta.url));
const agents = { codex: '.agents', claude: '.claude', copilot: '.github' };

// Git tracks only the executable bit, so normalize modes to what a fresh clone has.
function collect(files, dir, destination) {
  for (const name of readdirSync(dir).sort()) {
    const source = join(dir, name);
    const path = join(destination, name);
    const info = lstatSync(source);
    if (info.isDirectory()) collect(files, source, path);
    else if (info.isFile()) files.set(path, { content: readFileSync(source), mode: info.mode & 0o111 ? 0o755 : 0o644 });
    else throw new Error('Unsupported entry: ' + source);
  }
}

function generate(agent) {
  const stage = mkdtempSync(join(tmpdir(), 'speckit-'));
  try {
    const result = spawnSync('specify', [
      'init', '--here', '--integration', agent, '--non-interactive', '--ignore-agent-tools',
    ], { cwd: stage, encoding: 'utf8', timeout: 90000, stdio: ['ignore', 'pipe', 'pipe'] });
    if (result.error?.code === 'ENOENT') throw new Error('Install GitHub Spec Kit (specify CLI) on PATH.');
    if (result.error || result.status !== 0) {
      throw new Error('specify init failed for ' + agent + '. ' + (result.error?.message || result.stderr || result.stdout));
    }
    const files = new Map();
    collect(files, join(stage, '.specify'), 'specify');
    const skills = join(stage, agents[agent], 'skills');
    for (const name of readdirSync(skills).filter(name => name.startsWith('speckit-'))) {
      collect(files, join(skills, name), join('skills', name));
    }
    return files;
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

function validate(agent, files) {
  for (const path of [
    'specify/init-options.json', 'specify/templates/spec-template.md', 'skills/speckit-specify/SKILL.md',
  ]) {
    if (!files.get(join(path))?.content.length) throw new Error('Missing ' + path + ' for ' + agent);
  }
  if (files.get(join('specify/scripts/bash/create-new-feature.sh'))?.mode !== 0o755) {
    throw new Error('Missing executable create-new-feature.sh for ' + agent);
  }
  const options = JSON.parse(files.get(join('specify/init-options.json')).content);
  if (options.integration !== agent || !options.speckit_version) throw new Error('Unexpected init options for ' + agent);
  return options.speckit_version;
}

function main() {
  const generated = Object.keys(agents).map(agent => [agent, generate(agent)]);
  const version = generated.map(([agent, files]) => validate(agent, files))[0];
  for (const [agent, files] of generated) {
    rmSync(join(bundle, agent), { recursive: true, force: true });
    for (const [path, { content, mode }] of files) {
      const dest = join(bundle, agent, path);
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, content, { mode });
    }
    console.log('speckit/' + agent + ': ' + files.size + ' files');
  }
  console.log('Vendored Spec Kit ' + version + '. Keep speckit/UPSTREAM.md, speckit/LICENSE and the CI pin on this version.');
}

try { main(); } catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
