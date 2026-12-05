#!/usr/bin/env node
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

function getCacheBase() {
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Caches');
  }

  if (process.platform === 'win32') {
    return process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  }

  const xdgCacheHome = process.env.XDG_CACHE_HOME;
  if (xdgCacheHome && path.isAbsolute(xdgCacheHome)) {
    return xdgCacheHome;
  }
  return path.join(os.homedir(), '.cache');
}

function getEnvironmentPath(projectRoot, packageVersion) {
  const rootHash = crypto.createHash('sha256').update(projectRoot).digest('hex').slice(0, 16);
  const cacheDirectory = path.join(
    getCacheBase(),
    'google-workspace-mcp',
    `v${packageVersion}`,
    `${process.platform}-${process.arch}-${rootHash}`,
  );

  fs.mkdirSync(cacheDirectory, { recursive: true, mode: 0o700 });
  if (process.platform !== 'win32') {
    fs.chmodSync(cacheDirectory, 0o700);
  }
  return path.join(cacheDirectory, 'venv');
}

function failToStart(message, error) {
  process.stderr.write(`google-workspace-mcp: ${message}\n`);
  if (error) {
    process.stderr.write(`google-workspace-mcp: ${error.message}\n`);
  }
  process.exitCode = 127;
}

function main() {
  const executable = process.platform === 'win32' ? 'uv.exe' : 'uv';
  const projectRoot = fs.realpathSync(path.resolve(__dirname, '..'));
  const packageJson = require(path.join(projectRoot, 'package.json'));
  let environmentPath;

  try {
    environmentPath = getEnvironmentPath(projectRoot, packageJson.version);
  } catch (error) {
    failToStart('无法准备当前用户的 Python 环境缓存目录。', error);
    return;
  }

  const args = [
    'run',
    '--locked',
    '--no-dev',
    '--project',
    projectRoot,
    'workspace-mcp',
    ...process.argv.slice(2),
  ];

  let child;
  try {
    child = spawn(executable, args, {
      cwd: projectRoot,
      env: {
        ...process.env,
        UV_PROJECT_ENVIRONMENT: environmentPath,
        UV_PYTHON_DOWNLOADS: process.env.UV_PYTHON_DOWNLOADS || 'never',
        UV_NO_PROGRESS: '1',
        UV_COLOR: 'never',
      },
      shell: false,
      stdio: 'inherit',
    });
  } catch (error) {
    failToStart('无法启动 uv。请安装 uv，并确保其所在目录已加入 PATH。', error);
    return;
  }

  let spawnFailed = false;
  child.once('error', (error) => {
    spawnFailed = true;
    if (error.code === 'ENOENT') {
      failToStart('找不到 uv。请安装 uv，并确保其所在目录已加入 PATH。');
      process.stderr.write('运行环境还需要 Python 3.11 或更高版本。\n');
    } else {
      failToStart('启动 uv 失败。', error);
    }
  });

  child.once('exit', (code, signal) => {
    if (spawnFailed) return;
    if (signal) {
      const signalNumber = os.constants.signals[signal];
      process.exitCode = 128 + (signalNumber || 1);
      return;
    }
    process.exitCode = code === null ? 1 : code;
  });

  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    if (os.constants.signals[signal] === undefined) continue;
    process.once(signal, () => {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill(signal);
      }
    });
  }
}

main();
