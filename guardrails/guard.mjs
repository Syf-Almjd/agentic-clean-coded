// Runs before a tool call. Exit 2 blocks it, with the reason on stderr. Anything else exits 0.
// A safety net against accidents, not a sandbox.
import { danger } from './commands.mjs';
import { CommitWatch, scanCommit } from './commits.mjs';
import { changesOf, claimedBy, newSecrets, patchChanges } from './edits.mjs';
import { isPatch, projectRoot, readConfig, readInput, toolCall, warn } from './lib.mjs';
import { newState, TooComplex } from './shell.mjs';
import { running, stdinText } from './unwrap.mjs';

const shellTools = /^(bash|shell|sh|zsh|terminal|local_shell|shell_command|exec_command|run_in_terminal|run_shell_command|execute)$/i;
const editTools = /^(edit|write|multiedit|notebookedit|create|insert|apply_patch|str_replace\w*|(create|write|edit)_file|(insert_edit|replace_string|multi_replace_string)\w*)$/i;

class Blocked extends Error {}
const block = reason => { throw new Blocked(reason); };

function report(found) {
  const lines = [...new Set(found.map(({ path, line, kind }) => '  ' + path + ':' + line + ' ' + kind))];
  const more = lines.length > 20 ? ['  and ' + (lines.length - 20) + ' more'] : [];
  block(['this would store a credential:', ...lines.slice(0, 20), ...more,
    'Read it from the environment or a secret store instead. If it was real, tell the user to revoke it.'].join('\n'));
}

// Problems inside these checks are warnings: the check must not stop all editing.
function checkEdits(changes, cwd) {
  const attempt = check => { try { return check(); } catch (error) { warn('could not check an edit: ' + error.message); return null; } };
  const reason = attempt(() => claimedBy(changes, cwd));
  if (reason) block(reason);
  const found = attempt(() => newSecrets(changes, cwd));
  if (found?.length) report(found);
}

async function checkCommand(text, cwd) {
  const allowed = readConfig(projectRoot(cwd)).allow.includes(text.trim());
  const watch = new CommitWatch(cwd);
  try {
    for (const item of running(text, { cwd }, newState())) {
      const reason = allowed ? null : danger(item, cwd);
      if (reason) {
        block(reason + '.\nOnly the user can allow this. They can run it themselves or add the exact command to "allow" in '
          + '.agentic/guardrails/config.json. Do not reword it to get past this check.');
      }
      if (item.name === 'apply_patch') checkEdits(patchChanges(stdinText(item.command) ?? item.args[0]?.text ?? ''), watch.folder(item.scope));
      watch.see(item);
    }
  } catch (error) {
    if (error instanceof TooComplex || error instanceof RangeError) block('this command is nested too deeply to check. Split it into simple commands.');
    throw error;
  }
  for (const commit of watch.commits) {
    let result;
    try { result = await scanCommit(commit); } catch (error) {
      block('could not check this commit for credentials (' + error.message + '). Fix that first.');
    }
    if (result.notes.length) warn(result.notes.slice(0, 20).join(', ') + (result.notes.length > 20 ? ' and more' : ''));
    if (result.found.length) report(result.found);
  }
}

async function main() {
  const data = await readInput();
  if (!data) return;
  const { tool, args, cwd } = toolCall(data);
  // Older Codex versions send the shell command as a list of words.
  const quote = word => "'" + String(word).replaceAll("'", "'\\''") + "'";
  const given = args.command ?? args.cmd;
  const command = Array.isArray(given) ? given.map(quote).join(' ') : given;
  if (editTools.test(tool) || isPatch(command)) checkEdits(changesOf(args), cwd);
  else if ((shellTools.test(tool) || !tool) && typeof command === 'string') await checkCommand(command, cwd);
}

try { await main(); } catch (error) {
  if (error instanceof Blocked) {
    process.stderr.write('Blocked by the project guardrails: ' + error.message + '\n');
    process.exitCode = 2;
  } else warn('internal error, so this call was not checked: ' + error.message);
}
