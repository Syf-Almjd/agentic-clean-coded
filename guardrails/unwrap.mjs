// Finds the commands that really run behind sudo, env, bash -c, pipes into a shell, xargs, docker exec and similar.
import { parse, TooComplex } from './shell.mjs';

const set = text => new Set(text.split(' '));
// Options that take a separate value, so the value is not mistaken for the command.
const wrappers = {
  sudo: set('-u -g -h -p -C -T -U -D -R -r -t --user --group --host --prompt --chdir --chroot --role --type'),
  doas: set('-u -C'),
  env: set('-u -C --unset --chdir'),
  nice: set('-n --adjustment'),
  ionice: set('-c -n -p'),
  stdbuf: set('-i -o -e'),
  timeout: set('-s -k --signal --kill-after'),
  time: set('-f -o'),
  exec: set('-a'),
  caffeinate: set('-t -w'),
  xargs: set('-I -n -P -L -d -E -s -a -J -R --max-args --max-procs --max-lines --delimiter --arg-file --replace'),
  command: set(''), builtin: set(''), nohup: set(''), setsid: set(''), noglob: set(''), busybox: set(''),
};
const shells = set('bash sh zsh dash ksh ash fish');
const sshValues = set('-B -b -c -D -E -e -F -I -i -J -L -l -m -O -o -p -Q -R -S -W -w');
export const dockerValues = set('-H --host -c --context --config -l --log-level -f --file -p --project-name --profile --env-file --project-directory --parallel --ansi --progress');
const containerValues = set('-e --env --env-file -u --user -w --workdir -v --volume -p --publish --name --network --net --entrypoint --mount -h --hostname -l --label -m --memory --cpus --platform --add-host --index --pull --restart --cap-add --tmpfs --ulimit --shm-size --gpus --detach-keys');
export const kubeValues = set('-n --namespace --context --kubeconfig --cluster --user -s --server --token --as --request-timeout -v');

export const baseName = word => word.text.split(/[\\/]/).at(-1).replace(/\.exe$/i, '');

// Index of the first word that is not an option.
export function skipOptions(args, values) {
  let i = 0;
  while (i < args.length) {
    const { text } = args[i];
    if (text === '--') return i + 1;
    if (!/^-./.test(text)) return i;
    if (text.startsWith('--')) { i += values.has(text) ? 2 : 1; continue; }
    const at = [...text].findIndex((letter, n) => n > 0 && values.has('-' + letter));
    i += values.has(text) || at === text.length - 1 ? 2 : 1;
  }
  return i;
}

// What a command reads from a heredoc, a here-string or a pipe, when the text is known.
export function stdinText(command) {
  if (command.stdin !== null) return command.stdin;
  const producer = command.from;
  if (!producer) return null;
  const [first, ...args] = producer.words;
  const name = baseName(first);
  if (name === 'echo' || name === 'printf') return args.map(word => word.text.replace(/\\n/g, '\n')).join(name === 'echo' ? ' ' : '\n');
  if (name === 'tee' || (name === 'cat' && args.every(word => word.text.startsWith('-')))) return stdinText(producer);
  return null;
}

// Yields { name, args, command, scope } for every command the text runs.
export function* running(text, scope, state) {
  if (++state.depth > 200) throw new TooComplex('command is nested too deeply');
  for (const command of parse(text, scope, state)) yield* expand(command.words, command, command.scope, state);
  state.depth--;
}

function* expand(words, command, scope, state) {
  const first = words.findIndex(word => !/^[A-Za-z_]\w*\+?=/.test(word.text));
  if (first < 0) return;
  const name = baseName(words[first]);
  const args = words.slice(first + 1);
  const inner = rest => rest.length ? expand(rest, command, scope, state) : [];
  const join = list => list.map(word => word.text).join(' ');
  yield { name, args, command, scope };

  if (Object.hasOwn(wrappers, name)) {
    let start = skipOptions(args, wrappers[name]);
    const options = args.slice(0, start).map(word => word.text);
    if (name === 'command' && options.some(option => /^-[vV]/.test(option))) return;
    if (name === 'timeout') start++;
    let rest = args.slice(start);
    if (name === 'env') {
      const split = options.findIndex(option => /^(-S|--split-string)/.test(option));
      if (split >= 0) {
        const glued = options[split].replace(/^(-S|--split-string=?)/, '');
        return yield* running([glued, ...args.slice(split + 1).map(word => word.text)].join(' '), { parent: scope }, state);
      }
    }
    if (name === 'xargs') {
      const extra = (stdinText(command) ?? '').split(/\s+/).filter(Boolean);
      if (rest.length) rest = rest.concat(extra.map(text => ({ text, target: text.replace(/[$*~]/g, '\0') })));
    }
    yield* inner(rest);
  } else if (shells.has(name)) {
    let script = false;
    let i = 0;
    for (; i < args.length && /^[-+]./.test(args[i].text); i++) {
      const { text: option } = args[i];
      if (option === '--') { i++; break; }
      if (/^-[A-Za-z]*c/.test(option)) script = true;
      if (/^[-+][A-Za-z]*[oO]$/.test(option) || option === '--rcfile' || option === '--init-file') i++;
    }
    const body = script ? args[i]?.text : i >= args.length || args[i].text === '-' ? stdinText(command) : null;
    if (body) yield* running(body, { parent: scope }, state);
  } else if (name === 'eval') yield* running(join(args), scope, state);
  else if (name === 'ssh') {
    const rest = args.slice(skipOptions(args, sshValues) + 1);
    const body = rest.length ? join(rest) : stdinText(command);
    if (body) yield* running(body, { parent: scope }, state);
  } else if (name === 'find') {
    for (let i = 0; i < args.length; i++) {
      if (!/^-(exec|ok)(dir)?$/.test(args[i].text)) continue;
      const end = args.findIndex((word, n) => n > i && (word.text === ';' || word.text === '+'));
      yield* inner(args.slice(i + 1, end < 0 ? args.length : end));
    }
  } else if (/^(docker|podman|docker-compose)$/.test(name)) {
    let rest = args.slice(skipOptions(args, dockerValues));
    if (/^(compose|container)$/.test(rest[0]?.text)) rest = rest.slice(1 + skipOptions(rest.slice(1), dockerValues));
    if (!/^(exec|run)$/.test(rest[0]?.text)) return;
    rest = rest.slice(1);
    yield* inner(rest.slice(skipOptions(rest, containerValues) + 1));
  } else if (name === 'kubectl' || name === 'oc') {
    const end = args.findIndex(word => word.text === '--');
    if (args[skipOptions(args, kubeValues)]?.text === 'exec' && end >= 0) yield* inner(args.slice(end + 1));
  }
}
