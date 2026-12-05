# npm 启动方式

这个 npm 包提供 `google-workspace-mcp` 命令，用于启动随包发布的 Python MCP 服务。

运行前需要安装 Node.js 18 或更高版本、Python 3.11 或更高版本，以及 [uv](https://docs.astral.sh/uv/)。请确保 `uv` 和 npm 全局命令目录都在运行 MCP 的进程 `PATH` 中。

全局安装：

```sh
npm install --global @mutallip/google-workspace-mcp
```

`mcps` 配置使用命令名，无需填写本机安装路径：

```json
{
  "mcpServers": {
    "google-workspace": {
      "command": "google-workspace-mcp",
      "args": ["--transport", "stdio", "--permissions", "gmail:readonly"]
    }
  }
}
```

第一次启动时，`uv` 会根据包内的 `uv.lock` 在当前用户缓存目录创建隔离环境，并下载锁定的 Python 依赖。之后启动会复用该环境。包安装过程不会自动安装 Python 依赖。

Google Workspace 的认证方式、环境变量和权限参数请参阅上游项目 README。按需配置最小权限，避免授予不需要的发送或写入权限。
