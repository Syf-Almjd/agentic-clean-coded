// Decides whether one command is destructive. Returns a short reason, or null.
import { homedir } from 'node:os';
import { posix } from 'node:path';
import { dockerValues, kubeValues, skipOptions, stdinText } from './unwrap.mjs';
import { real } from './lib.mjs';

const set = text => new Set(text.split(' '));
const none = set('');

// Splits arguments into option names and the rest. '-S?' marks an option whose value can only be attached.
export function read(args, values = none) {
  const flags = new Set();
  const rest = [];
  for (let i = 0; i < args.length; i++) {
    const { text } = args[i];
    if (text === '--') { rest.push(...args.slice(i + 1)); break; }
    if (text.startsWith('--')) {
      flags.add(text.split('=')[0]);
      if (values.has(text)) i++;
    } else if (/^-./.test(text)) {
      for (let n = 1; n < text.length; n++) {
        flags.add('-' + text[n]);
        if (values.has('-' + text[n] + '?')) break;
        if (values.has('-' + text[n])) { if (n === text.length - 1) i++; break; }
      }
    } else rest.push(args[i]);
  }
  // Git and GNU tools accept shortened long options, such as --har for --hard.
  const has = (...names) => names.some(name => flags.has(name)
    || (name.startsWith('--') && [...flags].some(flag => flag.length > 3 && name.startsWith(flag))));
  return { has, rest };
}

const gitValues = set('-C -c --git-dir --work-tree --namespace --super-prefix --config-env --attr-source');
const commitValues = set('-m -F -C -c -t -S? -u? --message --file --author --date --template --reuse-message --reedit-message --fixup --squash --trailer --cleanup --pathspec-from-file');
const subcommandValues = {
  push: set('-o --push-option --repo --receive-pack --exec'),
  clean: set('-e --exclude'),
  branch: set('-u --set-upstream-to'),
  checkout: set('-b -B --orphan --conflict --pathspec-from-file'),
  switch: set('-c -C --orphan --conflict'),
  restore: set('-s --source --conflict --pathspec-from-file'),
  add: set('--chmod --pathspec-from-file'),
  stage: set('--chmod --pathspec-from-file'),
  commit: commitValues,
};

// The parts of a git command: folders given with -C, the subcommand and its options.
export function readGit(args) {
  const start = skipOptions(args, gitValues);
  const folders = args.slice(0, start).flatMap((word, i) => word.text === '-C' && args[i + 1] ? [args[i + 1].text] : []);
  const name = args[start]?.text ?? '';
  return { folders, name, args: args.slice(start + 1), ...read(args.slice(start + 1), Object.hasOwn(subcommandValues, name) ? subcommandValues[name] : none) };
}

const wholeTree = word => ['', '.', '..', ':', '*', '**', ':/*', ':(top)'].includes(word.text.replace(/^(\.\/)+/, '').replace(/\/+$/, ''));

function git(args) {
  const { name, has, rest } = readGit(args);
  const dry = has('-n', '--dry-run');
  if (name === 'push') {
    const forced = has('-f', '--force-with-lease', '--mirror') || rest.some(word => word.text.startsWith('+'));
    return forced && !dry ? 'a force push can erase commits on the remote' : null;
  }
  if (name === 'reset') return has('--hard') ? 'git reset --hard discards uncommitted work' : null;
  if (name === 'clean') return has('-f', '--force') && !dry ? 'git clean -f deletes untracked files' : null;
  if (name === 'branch') {
    return has('-D') || (has('-d', '--delete') && has('-f', '--force')) ? 'git branch -D can lose unmerged commits' : null;
  }
  if (name === 'checkout' && (has('-f', '--force') || (rest.some(wholeTree) && !has('-p', '--patch')))) return 'this git checkout discards uncommitted work';
  if (name === 'switch' && has('-f', '--force', '--discard-changes')) return 'this git switch discards uncommitted work';
  if (name === 'restore' && rest.some(wholeTree) && !has('-p', '--patch') && (has('-W', '--worktree') || !has('-S', '--staged'))) {
    return 'this git restore discards uncommitted work';
  }
  return null;
}

const systemFolders = set('/bin /boot /dev /etc /home /lib /opt /private /root /sbin /sys /usr /var /Applications /Library /System /Users /Volumes');
const within = (parent, path) => parent === '/' || path === parent || path.startsWith(parent + '/');

// True when deleting this path would take the home folder, the working folder, one above it or the system with it.
function wipes(word, cwd) {
  const path = word.target
    .replace(/^(\$\{HOME\b[^}]*\}|\$HOME(?!\w))/, '~')
    .replace(/^(\$\{PWD\b[^}]*\}|\$PWD(?!\w)|\$\(pwd\)|`pwd`|\$\(git rev-parse --show-toplevel\))/, '.')
    .replace(/(^|\/)[.*?!,{}[\]^]*\*[.*?!,{}[\]^]*\/*$/, '$1');
  const clean = value => posix.normalize(value).replace(/(.)\/+$/, '$1');
  if (/^~(\/|$)/.test(path)) return ['/', '/~'].includes(clean('/' + path));
  if (!path.startsWith('/')) return word.text !== '' && /^\.(\.(\/\.\.)*)?$/.test(clean(path || '.'));
  const full = clean(path);
  return systemFolders.has(full) || [homedir(), cwd, real(cwd)].some(folder => within(full, folder));
}

function rm(args, cwd) {
  const { has, rest } = read(args);
  if (!has('-r', '-R', '--recursive')) return null;
  return rest.some(word => wipes(word, cwd)) ? 'this rm deletes a whole project, home or system folder' : null;
}

function docker(args, compose) {
  const { rest, has } = read(args, dockerValues);
  const [group, action] = rest.map(word => word.text);
  if (compose || group === 'compose') {
    const words = args.map(word => word.text);
    const down = words.indexOf('down');
    const { has: downHas } = read(args.slice(down + 1), set('-t --timeout --rmi'));
    return down >= 0 && (compose ? group : action) === 'down' && downHas('-v', '--volumes') ? 'docker compose down -v deletes volumes and their data' : null;
  }
  if (group === 'volume' && /^(rm|remove|prune)$/.test(action)) return 'this deletes Docker volumes and their data';
  return group === 'system' && action === 'prune' && !has('--help') ? 'docker system prune deletes shared Docker data' : null;
}

const clients = set('psql mysql mariadb sqlite3 cockroach duckdb sqlcmd clickhouse-client clickhouse pgcli mycli litecli usql');

function sql(args, command) {
  const given = args.map(word => word.text.replace(/^-[ceQq](?=[^-\s])/, '').replace(/^--[\w-]+=/, ''));
  const statements = [...given, stdinText(command) ?? ''].join(';\n')
    .replace(/'(?:[^']|'')*'/g, "''").replace(/--[^\n]*/g, ' ').replace(/\/\*[\s\S]*?\*\//g, ' ').split(';');
  for (const statement of statements) {
    if (/\bDROP\s+(TABLE|DATABASE|SCHEMA|VIEW|MATERIALIZED|INDEX|SEQUENCE|TYPE|FUNCTION|PROCEDURE|TRIGGER|ROLE|USER|OWNED|EXTENSION|COLUMN|TABLESPACE)\b/i.test(statement)
      || /\bALTER\s+TABLE\b[\s\S]*\bDROP\s+(?!CONSTRAINT\b|DEFAULT\b|NOT\b|IDENTITY\b|EXPRESSION\b)/i.test(statement)) return 'this SQL drops data';
    if (/^\s*TRUNCATE\b(?!\s*\()/i.test(statement)) return 'TRUNCATE deletes every row';
    if (/\bDELETE\s+FROM\b/i.test(statement) && !/\bWHERE\b/i.test(statement)) return 'DELETE without WHERE deletes every row';
  }
  return null;
}

export function danger({ name, args, command }, cwd) {
  const texts = args.map(word => word.text);
  if (name === 'git') return git(args);
  if (name === 'rm' || name === 'grm') return rm(args, cwd);
  if (/^(terraform|tofu|terragrunt)$/.test(name)) {
    const { rest, has } = read(args);
    const action = name === 'terragrunt' && /^run(-all)?$/.test(rest[0]?.text) ? rest[1]?.text : rest[0]?.text;
    const flag = texts.some(text => /^--?destroy(=true)?$/.test(text));
    return (action === 'destroy' && !has('-help', '--help')) || (action === 'apply' && flag) ? 'this destroys infrastructure' : null;
  }
  if (name === 'kubectl' || name === 'oc') {
    const dry = texts.some(text => /^--dry-run=(client|server)$/.test(text));
    return texts[skipOptions(args, kubeValues)] === 'delete' && !dry ? 'kubectl delete removes cluster resources' : null;
  }
  if (name === 'helm') {
    const action = texts[skipOptions(args, set('-n --namespace --kube-context --kubeconfig'))];
    return /^(uninstall|delete|del|un)$/.test(action) && !texts.some(text => text.startsWith('--dry-run')) ? 'helm uninstall removes a release' : null;
  }
  if (name === 'docker' || name === 'podman') return docker(args, false);
  if (name === 'docker-compose') return docker(args, true);
  if (name === 'dropdb') return 'dropdb deletes a database';
  return clients.has(name) ? sql(args, command) : null;
}
