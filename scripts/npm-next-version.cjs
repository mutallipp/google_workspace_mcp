#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const pkg = require('../package.json');

function parseVersion(value) {
  if (!/^\d+\.\d+\.\d+$/.test(value)) {
    throw new Error(`需要稳定版本号，实际值：${value}`);
  }
  return value.split('.').map(Number);
}

function nextVersion(base, latest) {
  const versions = [parseVersion(base), parseVersion(latest)];
  versions.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const [major, minor, patch] = versions[1];
  return `${major}.${minor}.${patch + 1}`;
}

function main() {
  if (!process.env.GITHUB_OUTPUT || !process.env.GITHUB_SHA) {
    throw new Error('缺少 GitHub Actions 输出路径或提交标识');
  }
  const remote = execFileSync('git', ['ls-remote', 'origin', 'refs/heads/master'], { encoding: 'utf8' }).trim();
  const currentHead = remote.split(/\s+/)[0];
  if (!/^[a-f0-9]{40}$/i.test(currentHead)) {
    throw new Error('无法确定远程 master 的最新提交');
  }
  if (currentHead !== process.env.GITHUB_SHA) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, 'publish=false\n');
    console.log('master 已有更新，跳过旧提交的发布。');
    return;
  }
  const registry = '--registry=https://registry.npmjs.org';
  const latest = JSON.parse(execFileSync('npm', ['view', pkg.name, 'version', '--json', registry], { encoding: 'utf8' }));
  const headOutput = execFileSync('npm', ['view', `${pkg.name}@${latest}`, 'gitHead', '--json', registry], { encoding: 'utf8' }).trim();
  const publishedHead = headOutput ? JSON.parse(headOutput) : '';
  if (publishedHead === process.env.GITHUB_SHA) {
    fs.appendFileSync(process.env.GITHUB_OUTPUT, 'publish=false\n');
    console.log('当前提交已经发布，跳过重复发布。');
    return;
  }
  const version = nextVersion(pkg.version, latest);
  execFileSync('npm', ['version', version, '--no-git-tag-version'], { stdio: 'inherit' });
  fs.appendFileSync(process.env.GITHUB_OUTPUT, 'publish=true\n');
  console.log(`将发布 ${pkg.name}@${version}`);
}

if (require.main === module) main();
module.exports = { nextVersion, parseVersion };
