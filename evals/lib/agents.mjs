import { lstatSync } from 'node:fs';
import { resolve } from 'node:path';

// Each adapter may edit the temporary workspace and run the fixture's tests. None of them bypasses permissions.
// Flags come from claude 2.1.347 --help, codex-cli 0.178.0 exec --help and the GitHub Copilot CLI command reference.
const adapters = {
  claude: {
    command: 'claude',
    skills: '.claude/skills',
    args: model => [
      '--print', '--output-format', 'json', '--no-session-persistence',
      '--permission-mode', 'acceptEdits', '--permission-prompts', 'none',
      // The Skill tool is left out: a personal skill with the same name would win and can allow more tools by itself.
      '--allowedTools', 'Read(./**),Bash(node --test),Bash(node --test *),Bash(npm test),Bash(npm test *),Bash(git status *),Bash(git diff *)',
      ...(model ? ['--model', model] : []),
    ],
    usage: claudeUsage,
  },
  codex: {
    command: 'codex',
    skills: '.agents/skills',
    args: model => [
      'exec', '--json', '--ephemeral', '--color', 'never', '--sandbox', 'workspace-write',
      // Without these, the sandbox also allows writes to the temporary folder and to folders from the user's config.
      '-c', 'sandbox_workspace_write.exclude_tmpdir_env_var=true', '-c', 'sandbox_workspace_write.exclude_slash_tmp=true',
      '-c', 'sandbox_workspace_write.writable_roots=[]', '-c', 'sandbox_workspace_write.network_access=false',
      ...(model ? ['--model', model] : []), '-',
    ],
    usage: codexUsage,
  },
  copilot: {
    command: 'copilot',
    skills: '.github/skills',
    untested: true,
    args: (model, prompt) => [
      '--output-format=json', '--no-ask-user', '--no-auto-update', '--no-color', '--sandbox',
      '--allow-tool=write', '--allow-tool=shell(node --test)', '--allow-tool=shell(npm test)',
      ...(model ? ['--model=' + model] : []), '--prompt=' + prompt,
    ],
    promptInArgs: true,
    usage: () => null,
  },
};

export function selectAgent(name) {
  if (name?.startsWith('fake:')) {
    const script = resolve(name.slice('fake:'.length));
    if (!lstatSync(script, { throwIfNoEntry: false })?.isFile()) throw new Error('Fake agent script not found: ' + script);
    // A fake agent prints the same JSON as a real one, so tests cover the usage parsing too.
    return { name: 'fake', setup: 'claude', skills: adapters.claude.skills, command: process.execPath, args: () => [script], usage: text => claudeUsage(text) ?? codexUsage(text) };
  }
  if (!Object.hasOwn(adapters, name ?? '')) throw new Error('Choose --agent claude, codex, copilot or fake:<script>.');
  return { name, setup: name, ...adapters[name] };
}

const sum = values => values.reduce((total, value) => total + (value ?? 0), 0);

function jsonLines(text) {
  return text.split('\n').flatMap(line => {
    if (!/^\s*[{[]/.test(line)) return [];
    try { return JSON.parse(line); } catch { return []; }
  });
}

// modelUsage covers helper models and subagents too. usage covers the main loop only.
export function claudeUsage(text) {
  const result = jsonLines(text).findLast(event => event?.type === 'result');
  if (!result) return null;
  const models = Object.values(result.modelUsage ?? {});
  const usage = result.usage;
  let tokens = null;
  if (models.length) {
    tokens = {
      input: sum(models.flatMap(model => [model.inputTokens, model.cacheReadInputTokens, model.cacheCreationInputTokens])),
      cached: sum(models.map(model => model.cacheReadInputTokens)),
      output: sum(models.map(model => model.outputTokens)),
    };
  } else if (usage) {
    tokens = {
      input: sum([usage.input_tokens, usage.cache_read_input_tokens, usage.cache_creation_input_tokens]),
      cached: usage.cache_read_input_tokens ?? 0,
      output: usage.output_tokens ?? 0,
    };
  }
  return { tokens, costUsd: result.total_cost_usd ?? null, failed: result.is_error === true };
}

// Codex counts cached tokens inside input_tokens and reports no price.
export function codexUsage(text) {
  const events = jsonLines(text);
  const failed = events.some(event => event?.type === 'turn.failed');
  const usage = events.findLast(event => event?.type === 'turn.completed')?.usage;
  if (!usage) return failed ? { tokens: null, costUsd: null, failed } : null;
  return {
    tokens: { input: usage.input_tokens ?? 0, cached: usage.cached_input_tokens ?? 0, output: usage.output_tokens ?? 0 },
    costUsd: null,
    failed,
  };
}
