import { existsSync, readFileSync } from 'node:fs';

const defaults = { port: 8080, logLevel: 'info' };

export function loadConfig(path) {
  if (!existsSync(path)) return { ...defaults };
  const text = readFileSync(path, 'utf8');
  if (!text.trim()) return { ...defaults };
  try {
    return { ...defaults, ...JSON.parse(text) };
  } catch (error) {
    throw new Error(`Invalid config ${path}: ${error.message}`);
  }
}
