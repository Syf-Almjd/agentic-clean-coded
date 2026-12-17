#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { run } from './src/cli.mjs';

const tasks = JSON.parse(readFileSync(new URL('./data/tasks.json', import.meta.url), 'utf8'));
try {
  console.log(run(process.argv.slice(2), tasks));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
