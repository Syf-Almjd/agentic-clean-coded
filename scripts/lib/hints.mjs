import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { stat } from './paths.mjs';

// Use known markers only. Never interpolate shell bodies or arbitrary manifest values.
export function hints(target) {
  const commands = [];
  const markers = [
    'package.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock', 'bun.lockb', 'package-lock.json',
    'pyproject.toml', 'requirements.txt', 'go.mod', 'Cargo.toml', 'pom.xml', 'build.gradle',
    'build.gradle.kts', 'Gemfile', 'composer.json', 'pubspec.yaml', 'Package.swift', 'Makefile',
  ].filter(name => stat(join(target, name))?.isFile());
  if (markers.includes('package.json')) {
    const manifest = join(target, 'package.json');
    if (stat(manifest).size <= 1024 * 1024) {
      try {
        const { scripts } = JSON.parse(readFileSync(manifest, 'utf8'));
        const manager = markers.includes('pnpm-lock.yaml') ? 'pnpm'
          : markers.includes('yarn.lock') ? 'yarn'
          : markers.some(name => name.startsWith('bun.lock')) ? 'bun' : 'npm';
        for (const name of ['test', 'lint', 'typecheck', 'build']) {
          if (typeof scripts?.[name] === 'string') {
            commands.push(manager === 'npm' && name === 'test' ? 'npm test' : manager + ' run ' + name);
          }
        }
      } catch {
        console.warn('Could not parse package.json. Check scripts manually.');
      }
    }
  }
  if (markers.includes('go.mod')) commands.push('go test ./...');
  if (markers.includes('Cargo.toml')) commands.push('cargo test');
  const list = items => items.map(item => '`' + item + '`').join(', ');
  return [
    markers.length ? '- Root files include ' + list(markers) + '.' : '- Identify the project root and build tools.',
    commands.length ? '- Verify before running ' + list(commands) + '.' : '- Find verification commands in the project docs or CI.',
  ].join('\n');
}
