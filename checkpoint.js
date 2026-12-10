#!/usr/bin/env node
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const result = spawnSync(
  process.execPath,
  [path.join(__dirname, 'tools', 'build-data.mjs'), '--check'],
  { stdio: 'inherit' }
);

if (result.error) {
  console.error(`Could not run catalogue check: ${result.error.message}`);
  process.exitCode = 1;
} else {
  process.exitCode = result.status === null ? 1 : result.status;
}
