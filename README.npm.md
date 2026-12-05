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

## 自动发布

向 `master` 提交合并请求时运行单元测试；`master` 收到新提交时（包括合并请求合并和直接推送），再次运行测试，全部通过后才发布 npm。发布使用 npm Trusted Publishing，不需要保存长期 npm 密钥。每次新提交发布时，流水线比较仓库版本与 npm 最新稳定版本，自动递增较大版本的补丁号；重复运行已发布的同一提交或重跑旧提交会跳过发布。npm 查询失败或只有审核占位版本时，流水线会停止并报告错误。

可信发布绑定 GitHub 仓库 `mutallipp/google_workspace_mcp` 与工作流 `publish-npm.yml`。npm 首次审核未完成时，需要等待审核结束后才能安装或自动发布。
