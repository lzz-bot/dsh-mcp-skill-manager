# dsh-mcp-skill-manager

[English](README.md) | 简体中文

在 DeepSeek Harness 的「设置 → MCP 与技能」中，可以管理当前 profile 的 MCP 服务器，以及当前 profile 和 DSH 用户目录中的技能。

## 运行要求

- DeepSeek Harness `0.2.3-alpha.2` 及 `0.2.3` line 后续版本，`0.3.0-alpha.1` 及 `0.3` line 后续版本，或 `0.4.0-alpha.1` 及 `0.4` line 后续版本（已在 `0.2.3-alpha.2` 至 `0.4.0-alpha.2` 验证）。DSH 在安装或加载插件包时检查 `engines.dsh`。[软件包声明](package.json) · [DSH 发布记录](https://github.com/deepseek-ai/deepseek-harness/releases)
- 桌面或 Web profile，需提供 DSH 的 Settings、MCP 管理器和 Skills 服务。管理操作需要 DSH 所有者权限。

## 安装

要安装此版本，请在「插件 → 添加插件」中填写以下引用。

```text
github:lzz-bot/dsh-mcp-skill-manager#v0.2.5
```

也可以从本地源码安装。

1. 在本仓库根目录运行 `npm pack`。
2. 打开「插件 → 添加插件」，填写生成的 `.tgz` 文件的绝对路径。直接从源码安装时，填写仓库根目录的绝对路径。
3. 打开「设置 → MCP 与技能」，进入「MCP 服务器」或「技能」页签。

插件在 `package.json` 中维护自己的语义化版本，Git 发布标签使用 `v<插件版本>`。支持的 DSH 版本单独声明在 `engines.dsh` 中。[DSH 插件打包和安装指南](https://deepseek-harness.github.io/deepseek-harness/develop/basic/publish)

## MCP 服务器

在列表中按名称搜索服务器，点「编辑」查看或修改配置。通过行尾开关启停服务器，在「更多操作」中测试连接、重连、管理授权或删除配置。「添加服务器」提供 `stdio` 和 `streamable-http` 两种 JSON 模板。服务器名称是 DSH 工具命名空间的一部分。用 JSON 数组填写 `args`，宿主会将每项作为独立参数传给 `command`。

```json
{
  "transport": "streamable-http",
  "url": "https://mcp.example.com/mcp",
  "headers": { "Authorization": "Bearer ${credential:MY_MCP_TOKEN}" }
}
```

DSH 在连接时解析凭据引用。可以通过 DSH 的凭据提供方或宿主环境提供 `MY_MCP_TOKEN`。OAuth 服务器可在 JSON 中填写 `oauth.credentialKey` 等原生选项，然后在页面连接账号。连接测试会建立临时连接并列出工具，显示连接和清理结果。[DSH MCP 客户端配置](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/mcp/mcp-client/README.zh.md) · [MCP 传输规范](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)

通过页面新增的服务器写入当前 profile `cordis.patch.yml` 的 `mcp-manager.config.servers`。编辑、开关和删除在 DSH Settings 中按服务器键提交，跟随 DSH 原生热重载。通过插件或独立配置行注册到 MCP 管理器的服务器会显示运行状态和可用的连接操作，配置由其来源维护。直接挂载的 `dsh-mcp-client` 由原配置维护。继承的 Settings 条目可以编辑或停用，删除适用于 profile 自己添加的条目。[DSH MCP 管理器](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.2.3-alpha.3/packages/mcp/mcp-manager/README.zh.md) · [DSH Settings](https://deepseek-harness.github.io/deepseek-harness/reference/subsystems/settings)

## 技能

技能页直接显示已发现的技能，可按名称或描述搜索。「DSH 用户目录」下的条目可以直接查看 `SKILL.md`，也可以通过「更多操作」编辑或删除。支持 `$DSH_HOME/skills` 中的目录、平铺 `.md` 文件和符号链接。

链接技能的编辑器会显示实际 `SKILL.md` 路径。「保存到链接源」会修改该文件，所有使用同一文件的应用都能读到更改。删除安装链接会从 DSH 用户目录移除这个链接，源文件仍在原处。

- 「新建技能」编辑标准 `SKILL.md`。`name` 使用 DSH 支持的小写连字符格式，`description` 最长 1,024 个字符。
- 「导入文件夹」选择一个直接包含 `SKILL.md` 的目录。目录名须与 frontmatter 的 `name` 一致。导入保留子目录和文件内容，包括 `scripts/`、`references/` 和 `assets/`。浏览器上传按普通文件保存，脚本可通过对应解释器运行。
- 在「Profile 托管技能」列表查看或编辑说明、启用、停用或删除。每个文件夹最多 256 个文件、8 MiB，编辑器支持最多 128 KiB 的 `SKILL.md`。[Agent Skills 规范](https://agentskills.io/specification)

通过页面新建和导入的托管技能存放在 `$DSH_HOME/profiles/<profile>/dsh-mcp-skill-manager/skills/<name>/`，启用后通过 DSH 文件系统 Skill provider 进入原生注册表，支持渐进式加载、相对资源路径和 DSH 调用控制字段。停用会保留资源并撤下技能入口，删除会移除插件存储中的整个副本。导入后的副本与原有文件各自独立。工作区和 preset 的同名技能按 DSH 作用域规则选择，具体会话里可用的技能以会话引用目录为准。[DSH Skills 子系统](https://deepseek-harness.github.io/deepseek-harness/reference/subsystems/skills)

## 开发

Cordis 组合包加载宿主入口，并通过客户端入口在 DSH Settings slot 中注册页面。DSH Connection 为管理接口执行来源检查、认证和所有者权限校验。停用插件会撤下设置入口和托管技能提供方。DSH 会继续加载已写入 profile 的 MCP 配置。[组合包补丁](cordis.patch.yml) · [宿主入口](index.js) · [客户端入口](client.js) · [DSH 设置扩展指南](https://deepseek-harness.github.io/deepseek-harness/reference/cookbook/adding-a-settings-card)

`npm test` 验证 MCP Settings 的逐项修改、上传校验与取消、技能编辑冲突，以及托管技能和原生安装的文件生命周期。测试使用模拟服务和临时目录。DSH 运行时提供所需的两个 peer 包。

## 许可证与项目声明

本项目是面向 DeepSeek Harness 的社区插件，采用 MIT 许可证。[许可证](LICENSE)
