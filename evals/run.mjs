#!/usr/bin/env node
// Compares an agent with and without the workplace on small golden tasks. Real agents cost money. See evals/README.md.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { selectAgent } from './lib/agents.mjs';
import { collect, commitAll, git, overlay, writeFiles } from './lib/files.mjs';
import { removeFolder, runProcess, stopEverything, tempFolder } from './lib/process.mjs';
import { score } from './lib/score.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const tasksDir = join(root, 'evals', 'tasks');
const arms = ['baseline', 'guidance', 'workplace', 'team'];
const usage = `Usage: node evals/run.mjs --agent claude|codex|copilot|fake:<script>
         [--task id] [--arm baseline|guidance|workplace|team|both] [--runs N] [--model M] [--worker-model M] [--timeout seconds] [--yes]
       node evals/run.mjs --self-test    check the tasks offline, without an agent`;

function loadTasks(only) {
  const ids = readdirSync(tasksDir, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  if (only !== undefined && !ids.includes(only)) throw new Error('Unknown task: ' + only + '. Choose ' + ids.join(', ') + '.');
  return ids.filter(id => only === undefined || id === only).map(id => {
    const dir = join(tasksDir, id);
    return { id, dir, ...JSON.parse(readFileSync(join(dir, 'task.json'), 'utf8')), prompt: readFileSync(join(dir, 'prompt.md'), 'utf8').trim() };
  });
}

function wholeNumber(value, name) {
  if (!/^[1-9]\d{0,4}$/.test(value)) throw new Error(name + ' must be a whole number of 1 or more.');
  return Number(value);
}

// The workspace reveals neither this repository's path nor the hidden checks.
function agentEnvironment(cwd) {
  const env = { ...process.env, PWD: cwd };
  for (const name of ['OLDPWD', 'INIT_CWD', 'MAKEFLAGS', 'MFLAGS', 'MAKELEVEL', 'NODE_TEST_CONTEXT', 'CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT']) delete env[name];
  return env;
}

// Every arm gets the same task and closing line. Skills are named by path, because slash commands differ between agents.
function promptFor(task, arm, agent) {
  const skill = name => agent.skills + '/' + name + '/SKILL.md';
  const workplace = 'Read ' + skill('build') + ' and follow it for the task below. Then read ' + skill('review')
    + ', review your own diff with it and fix what the review confirms.';
  return [
    ...(arm === 'workplace' ? [workplace] : []),
    // The team arm does the same work, but the lead hands parts of it to the cheaper workers in .agentic/team.json.
    ...(arm === 'team' ? ['You are the lead. Read ' + agent.skills + '/team/references/lead.md and hand the work, or parts of it, '
      + 'to the workers that .agentic/team.json names, as it describes. Check every result yourself. ' + workplace] : []),
    task.prompt,
    'Nobody can answer questions during this run. State your assumptions and finish the task in the working tree without committing.',
  ].join('\n\n');
}

function prepare(task, arm, agent, options) {
  const dir = tempFolder();
  writeFiles(dir, collect(join(task.dir, 'fixture')).files);
  git(dir, 'init', '--quiet', '--template=', '--initial-branch=main');
  commitAll(dir, 'Initial commit');
  if (arm !== 'baseline') {
    const setup = spawnSync('bash', [join(root, 'scripts', 'adopt.sh'), dir, '--workflow', agent.setup], { encoding: 'utf8', timeout: 60_000 });
    if (setup.error || setup.status !== 0) throw new Error('Workplace setup failed. ' + (setup.error?.message ?? setup.stderr));
    if (arm === 'team') {
      const team = { workers: 'host', model: options.workerModel, timeoutMinutes: 10, maxRounds: 3 };
      writeFiles(dir, new Map([['.agentic/team.json', { content: JSON.stringify(team, null, 2) + '\n', mode: 0o644 }]]));
    }
    commitAll(dir, 'Set up the workplace');
  }
  return { dir, base: collect(dir) };
}

async function runOnce(task, arm, agent, prompt, options) {
  const { dir, base } = prepare(task, arm, agent, options);
  try {
    const result = await runProcess(agent.command, agent.args(options.model, prompt), {
      cwd: dir, env: agentEnvironment(dir), input: agent.promptInArgs ? '' : prompt + '\n', timeout: options.timeout * 1000,
    });
    const reported = agent.usage(result.stdout);
    const failed = result.error || result.status !== 0 || reported?.failed;
    const status = result.timedOut ? 'timeout' : failed ? 'error' : 'ok';
    const scored = await score(task, base, collect(dir));
    return {
      status, passed: status === 'ok' && scored.accepted && scored.existingTestsPass && !scored.forbidden.length, ...scored,
      seconds: result.seconds, tokens: reported?.tokens ?? null, costUsd: reported?.costUsd ?? null,
      ...(status === 'error' && { error: (result.error ?? (result.stderr.trim() || result.stdout.trim() || 'exit ' + result.status)).slice(-2000) }),
    };
  } finally {
    removeFolder(dir);
  }
}

function table(rows) {
  const widths = rows[0].map((_, column) => Math.max(...rows.map(row => String(row[column]).length)));
  return rows.map(row => row.map((cell, column) => String(cell).padEnd(widths[column])).join('  ').trimEnd()).join('\n');
}

const yes = value => value === undefined ? '-' : value ? 'yes' : 'NO';
const total = tokens => tokens ? tokens.input + tokens.output : null;
const dollars = value => value === null ? '-' : '$' + value.toFixed(4);

// Unknown values stay unknown. Say how many runs a median covers when some did not report one.
function median(values) {
  const known = values.filter(value => value !== null && value !== undefined).sort((a, b) => a - b);
  if (!known.length) return '-';
  const middle = known.length / 2;
  const value = known.length % 2 ? known[Math.floor(middle)] : (known[middle - 1] + known[middle]) / 2;
  return Math.round(value * 10) / 10 + (known.length < values.length ? ' (' + known.length + ' of ' + values.length + ' runs)' : '');
}

function report(runs) {
  console.log('\n' + table([
    ['task', 'arm', 'run', 'status', 'passed', 'accepted', 'old tests', 'forbidden', 'lines', 'files', 'records', 'seconds', 'tokens', 'cost'],
    ...runs.map(run => [
      run.task, run.arm, run.run, run.status, yes(run.passed), yes(run.accepted), yes(run.existingTestsPass), run.forbidden?.length ?? '-',
      '+' + (run.added ?? '?') + '/-' + (run.removed ?? '?'), run.files ?? '-', run.recordFiles ?? '-', run.seconds ?? '-',
      total(run.tokens ?? null) ?? '-', dollars(run.costUsd ?? null),
    ]),
  ]));
  for (const run of runs) {
    for (const detail of [...(run.forbidden ?? []), ...(run.failures ?? []).map(name => 'failed: ' + name), ...(run.error ? [run.error] : [])]) {
      console.log('  ' + run.task + ' ' + run.arm + ' ' + run.run + ': ' + detail.split('\n').at(-1));
    }
  }
  console.log();
  for (const arm of arms) {
    const own = runs.filter(run => run.arm === arm);
    if (!own.length) continue;
    const finished = own.filter(run => run.status !== 'error');
    console.log(arm + ': ' + finished.filter(run => run.passed).length + ' of ' + finished.length + ' passed, '
      + (own.length - finished.length) + ' agent errors (not counted)');
    console.log('  median lines added ' + median(finished.map(run => run.added)) + ', seconds ' + median(finished.map(run => run.seconds))
      + ', tokens ' + median(finished.map(run => total(run.tokens))));
  }
  console.log('These runs are a small sample. Read evals/README.md before drawing conclusions.');
}

function version(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', timeout: 20_000, stdio: ['ignore', 'pipe', 'ignore'] });
  return result.status === 0 ? result.stdout.trim() : null;
}

async function evaluate(values) {
  const agent = selectAgent(values.agent);
  const tasks = loadTasks(values.task);
  const arm = values.arm ?? 'both';
  if (arm !== 'both' && !arms.includes(arm)) throw new Error('Choose --arm baseline, guidance, workplace, team or both.');
  const workerModel = values['worker-model'];
  if ((arm === 'team') !== (workerModel !== undefined)) throw new Error('Give --worker-model, such as haiku, with --arm team and only then.');
  if (workerModel !== undefined && !/^[\w.:/@+-]{1,200}$/.test(workerModel)) throw new Error('--worker-model must be a model id.');
  const options = { model: values.model, workerModel, timeout: wholeNumber(values.timeout ?? '900', '--timeout') };
  const repeat = wholeNumber(values.runs ?? '1', '--runs');
  // Alternate the arms, so a slow hour at the provider does not hit only one of them.
  const plan = Array.from({ length: repeat }, (_, index) => index + 1).flatMap(run =>
    tasks.flatMap(task => arms.filter(name => arm === 'both' ? ['baseline', 'workplace'].includes(name) : arm === name).map(name => ({ task, arm: name, run }))));
  console.log('Planned agent runs: ' + plan.length + ' (' + agent.name + ', up to ' + options.timeout + ' seconds each)');
  if (agent.name !== 'fake') console.log('Real agents use your subscription or API credit.');
  if (agent.untested) console.log('The ' + agent.name + ' adapter follows the official docs but has never been run.');
  if (plan.length > 1 && !values.yes) throw new Error('Add --yes to start ' + plan.length + ' agent runs.');
  const agentVersion = version(agent.command, ['--version'], root);
  if (agentVersion === null) throw new Error('Cannot run ' + agent.command + '. Install it and sign in first.');

  const started = new Date().toISOString();
  const results = join(root, 'evals', 'results');
  mkdirSync(results, { recursive: true });
  const stamp = started.replace(/\D/g, '') + '-' + agent.name;
  let file = join(results, stamp + '.json');
  for (let copy = 2; existsSync(file); copy += 1) file = join(results, stamp + '-' + copy + '.json');
  const record = {
    started, agent: agent.name, agentVersion, model: options.model ?? null, workerModel: workerModel ?? null, timeoutSeconds: options.timeout,
    workplace: { version: readFileSync(join(root, 'VERSION'), 'utf8').trim(), commit: version('git', ['rev-parse', 'HEAD'], root), modified: version('git', ['status', '--porcelain'], root) !== '' },
    platform: process.platform, node: process.version, runs: [],
  };
  for (const { task, arm: name, run } of plan) {
    console.log('Running ' + task.id + ' ' + name + ' ' + run);
    const prompt = promptFor(task, name, agent);
    let outcome;
    try { outcome = await runOnce(task, name, agent, prompt, options); } catch (error) { outcome = { status: 'error', passed: false, error: error.message }; }
    record.runs.push({ task: task.id, arm: name, run, prompt, ...outcome });
    // Save after every run, so an interruption loses no paid result.
    writeFileSync(file, JSON.stringify(record, null, 2) + '\n');
  }
  report(record.runs);
  console.log('Saved ' + file);
  if (record.runs.some(run => run.status === 'error')) process.exitCode = 1;
}

// Proves that each task fails before the work is done and passes with the reference solution.
async function selfTest(only) {
  let broken = 0;
  for (const task of loadTasks(only)) {
    const base = collect(join(task.dir, 'fixture'));
    const solution = { files: overlay(base.files, collect(join(task.dir, 'solution')).files), problems: [] };
    const before = await score(task, base, base);
    const after = await score(task, base, solution);
    const problems = [
      before.accepted && 'the checks pass without any work',
      before.checksRan !== task.checks && 'expected ' + task.checks + ' checks on the fixture, ran ' + before.checksRan,
      !before.existingTestsPass && 'the fixture tests fail',
      !after.accepted && 'the solution fails the checks',
      !after.existingTestsPass && 'the solution breaks the fixture tests',
      after.forbidden.length && 'the solution makes forbidden changes: ' + after.forbidden.join(', '),
    ].filter(Boolean);
    broken += problems.length ? 1 : 0;
    console.log(problems.length ? 'FAIL ' + task.id + ': ' + [...problems, ...after.failures].join('; ')
      : 'OK   ' + task.id + ': ' + before.failures.length + ' of ' + task.checks + ' checks fail on the fixture, all pass with the solution (+'
        + after.added + '/-' + after.removed + ')');
  }
  if (broken) throw new Error(broken + ' tasks are broken.');
}

async function main() {
  const text = { type: 'string' };
  const { values } = parseArgs({ options: {
    agent: text, task: text, arm: text, runs: text, model: text, 'worker-model': text, timeout: text,
    yes: { type: 'boolean' }, 'self-test': { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
  } });
  if (values.help) return console.log(usage);
  if (values['self-test']) return selfTest(values.task);
  if (!values.agent) throw new Error(usage);
  await evaluate(values);
}

for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143]]) {
  process.on(signal, () => { stopEverything(); process.exit(code); });
}
main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
