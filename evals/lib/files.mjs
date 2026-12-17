import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { devNull } from 'node:os';
import { dirname, join } from 'node:path';

// Reads a folder into memory, where a running agent cannot change it. Symlinks and installed packages are reported, never followed.
export function collect(dir) {
  const files = new Map();
  const problems = [];
  const walk = prefix => {
    for (const entry of readdirSync(join(dir, prefix), { withFileTypes: true })) {
      const path = prefix + entry.name;
      if (entry.name === '.git') continue;
      if (entry.isSymbolicLink()) problems.push('symlink ' + path);
      else if (entry.name === 'node_modules') problems.push('installed packages ' + path);
      else if (entry.isDirectory()) walk(path + '/');
      else if (entry.isFile()) {
        files.set(path, { content: readFileSync(join(dir, path)), mode: statSync(join(dir, path)).mode & 0o777 });
      }
    }
  };
  walk('');
  return { files, problems };
}

export function writeFiles(dir, files) {
  for (const [path, { content, mode }] of files) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content, { mode });
  }
}

// Trusted files win, also over a folder with the same name or a file where a folder belongs.
export function overlay(files, trusted) {
  const result = new Map(files);
  for (const path of trusted.keys()) {
    for (const other of result.keys()) {
      if (other.startsWith(path + '/') || path.startsWith(other + '/')) result.delete(other);
    }
  }
  for (const [path, file] of trusted) result.set(path, file);
  return result;
}

// Personal Git settings, hooks and signing must not change the fixture history or the diff.
export function git(dir, ...args) {
  return execFileSync('git', ['-c', 'user.name=Eval', '-c', 'user.email=eval@example.invalid', ...args], {
    cwd: dir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
    env: { PATH: process.env.PATH, GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_NOSYSTEM: '1' },
  });
}

export function commitAll(dir, message) {
  git(dir, 'add', '--all', '--force');
  git(dir, 'commit', '--quiet', '--allow-empty', '--message', message);
}
