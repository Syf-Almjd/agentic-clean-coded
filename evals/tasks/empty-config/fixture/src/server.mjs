import { createServer } from 'node:http';
import { loadConfig } from './config.mjs';

export function start(configPath) {
  const { port } = loadConfig(configPath);
  return createServer((request, response) => response.end('ok\n')).listen(port);
}
