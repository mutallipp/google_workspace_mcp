'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { nextVersion } = require('../scripts/npm-next-version.cjs');

test('基于源码与已发布版本中较大的版本递增补丁号', () => {
  assert.equal(nextVersion('2.8.0', '2.8.5'), '2.8.6');
  assert.equal(nextVersion('3.0.0', '2.8.5'), '3.0.1');
});

test('不能将审核占位版本作为稳定版本发布', () => {
  assert.throws(() => nextVersion('2.8.0', '0.0.0-stage'), /稳定版本/);
});

function runWithRegistry(fakeProgram, masterSha = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-release-test-'));
  fs.mkdirSync(path.join(dir, 'scripts'));
  fs.copyFileSync(path.resolve(__dirname, '../scripts/npm-next-version.cjs'), path.join(dir, 'scripts/npm-next-version.cjs'));
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: '@example/workspace-mcp', version: '2.8.0' }));
  fs.writeFileSync(path.join(dir, 'npm'), `#!/usr/bin/env node\n${fakeProgram}\n`, { mode: 0o755 });
  fs.writeFileSync(path.join(dir, 'git'), `#!/usr/bin/env node\nconsole.log(${JSON.stringify(masterSha)} + '\\trefs/heads/master');\n`, { mode: 0o755 });
  const output = path.join(dir, 'output');
  const env = { PATH: `${dir}${path.delimiter}${path.dirname(process.execPath)}${path.delimiter}/usr/bin${path.delimiter}/bin`, GITHUB_SHA: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', GITHUB_OUTPUT: output };
  const result = spawnSync(process.execPath, [path.join(dir, 'scripts/npm-next-version.cjs')], { env, cwd: dir, encoding: 'utf8' });
  return { result, output: fs.existsSync(output) ? fs.readFileSync(output, 'utf8') : '' };
}

test('registry 查询失败时终止且不允许发布', () => {
  const { result, output } = runWithRegistry('process.exit(1);');
  assert.notEqual(result.status, 0);
  assert.equal(output, '');
});

test('同一提交已经发布时跳过重复发布', () => {
  const { result, output } = runWithRegistry("console.log(process.argv.includes('gitHead') ? JSON.stringify('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa') : JSON.stringify('2.8.1'));");
  assert.equal(result.status, 0);
  assert.equal(output, 'publish=false\n');
});

test('旧提交重新运行时不会覆盖新的发布', () => {
  const { result, output } = runWithRegistry('process.exit(1);', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');
  assert.equal(result.status, 0);
  assert.equal(output, 'publish=false\n');
});
