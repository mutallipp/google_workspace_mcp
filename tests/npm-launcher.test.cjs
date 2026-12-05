'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const launcher = path.resolve(__dirname, '../bin/google-workspace-mcp.cjs');

test('转发参数、标准输入输出及退出码', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-mcp-test-'));
  const log = path.join(dir, 'args.json');
  const fake = path.join(dir, 'uv');
  fs.writeFileSync(fake, `#!/usr/bin/env node
const fs = require('node:fs');
fs.writeFileSync(process.env.ARGS_LOG, JSON.stringify({args: process.argv.slice(2), cache: process.env.UV_PROJECT_ENVIRONMENT}));
process.stdin.pipe(process.stdout);
process.stdin.on('end', () => { process.exitCode = 23; });
`, { mode: 0o755 });
  const result = spawnSync(process.execPath, [launcher, '--transport', 'stdio', '--permissions', 'gmail:readonly'], {
    input: 'mcp input\n', encoding: 'utf8',
    env: { HOME: dir, PATH: `${dir}${path.delimiter}${path.dirname(process.execPath)}${path.delimiter}/usr/bin${path.delimiter}/bin`, ARGS_LOG: log },
  });
  assert.equal(result.status, 23);
  assert.equal(result.stdout, 'mcp input\n');
  const actual = JSON.parse(fs.readFileSync(log, 'utf8'));
  assert.deepEqual(actual.args.slice(0, 4), ['run', '--locked', '--no-dev', '--project']);
  assert.deepEqual(actual.args.slice(-5), ['workspace-mcp', '--transport', 'stdio', '--permissions', 'gmail:readonly']);
  assert.ok(path.isAbsolute(actual.cache));
});

test('找不到 uv 时返回错误并说明原因', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-mcp-test-'));
  const result = spawnSync(process.execPath, [launcher], { encoding: 'utf8', env: { HOME: dir, PATH: dir } });
  assert.equal(result.status, 127);
  assert.match(result.stderr, /找不到 uv/);
  assert.equal(result.stdout, '');
});
