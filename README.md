# dsh-nvim-tui

用 **Neovim 当渲染壳** 的 [DeepSeek Harness (dsh)](https://www.npmjs.com/package/@deepseek-ai/dsh)
TUI：聊天区就是普通 nvim buffer——搜索、复制、可视模式、你的 colorscheme / statusline /
LSP 全部生效。Node runner 通过 msgpack-RPC 把 agent 事件流渲染进去，把输入回传给 agent。

```
dsh --profile tui
└─ nvim-tui-runner（Node / Cordis 插件）
    ├─ 订阅 session/event，注入 agents / agentDefaultModel
    └─ spawn nvim --listen <socket>（内置 TUI 渲染终端）
         └─ msgpack-RPC 双向：事件 → buffer，输入 → agent.followup
```

## 快速开始

```bash
# 安装到 dsh 官方 tui profile
dsh plugin --profile tui add kovey/dsh-nvim-tui
dsh --profile tui
```

也可以装进任意自定义 profile（如 `nvim-tui`），两者等价：

```bash
dsh plugin --profile nvim-tui add kovey/dsh-nvim-tui
dsh --profile nvim-tui
```

`dsh plugin add` 会把声明了 `dsh.bundle` 的依赖并入该 profile 的 bundles 层栈，
无需手改 `package.json`。启动后输入 `/help` 查看命令，输入 `/` 弹出补全。

常用启动参数：`--resume <id>` / `--continue` / `--model provider/model` /
`--permission <name>` / `--help`（见 [docs/CONFIG.md](./docs/CONFIG.md#命令行参数)）。

### 更新

```bash
# git 依赖用 #tag 重写 ref；update / --latest 推不动 git ref
dsh plugin --profile tui add "kovey/dsh-nvim-tui#<tag>"
```

宿主与插件版本的对应关系、逐版本升级步骤见 [UPGRADE.md](./UPGRADE.md)。

## 运行依赖

| 依赖 | 要求 | 说明 |
|---|---|---|
| [dsh](https://www.npmjs.com/package/@deepseek-ai/dsh) | `>=0.3.0-rc.1 <0.4.0` | 已实测 **0.3.0-rc.3** 隔离宿主与 **0.3.0-rc.5** 真实 `nvim-tui` profile 等价副本上的 headless 启动（exit 0）：**最小 profile（`@deepseek-ai/dsh-base@0.3.0-rc.3` + `dsh-nvim-tui` 打包产物）下 peer 全绑定 rc.3**（`@deepseek-ai/cordis` 4.2.1），rc.3 path-mapped 类型检查 exit 0；`devDependencies` 的 20 个 `@deepseek-ai/dsh-*` 钉 `0.3.0-rc.3`（含 TUI 挂载的 `@deepseek-ai/dsh-host-webserver`、`@deepseek-ai/dsh-client-connection`、`@deepseek-ai/dsh-deepseek-chat-import`、`@deepseek-ai/dsh-experimental-worktree`、`@deepseek-ai/dsh-mcp-manager`、`@deepseek-ai/dsh-client-ui-connectors`）、`@deepseek-ai/cordis` 对齐 `~4.2.1`（共 21 个 `@deepseek-ai/*`），既有 4 条 `peerDependencies` 与 `engines.dsh` 保持 `>=0.3.0-rc.1 <0.4.0`（兼容 rc.1+ 宿主；新增的 5 条 peer 为 `>=0.3.0-rc.3 <0.4.0`）；rc.1 → rc.3 对 TUI 消费面**无 breaking**（只有注释改动，见 [docs/RC3-ADAPTATION.md](./docs/RC3-ADAPTATION.md)），rc.3 的 user-questions 超时面两条路径都已在 TUI 落地（blocking `timeout.id` 倒计时 + `h` hold；timed `wait:{callId,timed:true}` 的 `attachWait` claim 倒计时 / `h` 保持 / 到期释放 claim，见下）；**没有**做真实模型对话，也**没有**在 rc.3 上逐项重跑子代理 / AgentTeam / worktree / MCP 的能力真机 smoke（历史真机基线仍是更早的 rc 版本）；完整 profile 未在 rc.3 上验证，rc.5 上以真实 `nvim-tui` profile 等价副本验证 headless 启动、三服务挂载与真实 TUI 会话命令级 E2E（`/worktree new|list|exit`、`/changes stage|commit`、`@` 插件候选、`/mcp import` 扫描；真实账号导入 / MCP OAuth 成功 / 子代理 `/model` 命令级未跑，见下）；0.2.2 及更早系列不再声明兼容（历史记录见 [docs/RC4-ADAPTATION.md](./docs/RC4-ADAPTATION.md)） |
| [Neovim](https://neovim.io) | 0.9+（推荐 0.10+） | 0.10+ 完整体验（输入框四边框、弹窗提示嵌入边框）；0.9 可运行但降级 |
| Node.js | `^24.22.3 \|\| >=26.13.1` | 跟随 dsh 0.3.0-rc.1 / rc.3 的 `engines` 要求（逐字一致）；旧 Node 不在支持范围，验证在 Node 24.22.3 上完成；**TUI 启动时主动检查 Node 版本**（`src/kernel/node-version.ts`），不在范围内会在创建 App / boot 之前向 stderr 打印当前版本与 `nvm use 24.22.3` 提示并以 exit 1 退出（`--help` / `--version` 不受影响）；Node 24.22.3 起截断的 zstd 帧解压抛 `Z_BUF_ERROR`，TUI 已把该情况归为 torn → `empty` |

- **Neovim 0.9–0.12 全系列支持**：代码里只有 `nvim-0.9` / `nvim-0.10` 两档闸门，
  0.11 / 0.12 自动走完整分支；已逐项核对 0.12.6 的 breaking changes，均未使用。
- **Node 版本 guard**：dsh 启动器自己不会拒绝旧 Node（Node 24.18 下 `dsh --version`
  仍 exit 0），所以 TUI 在 `apply()` 里——`--help` / `--version` / 未知参数处理之后、
  `createApp` 与 boot 之前——检查 `process.versions.node`：24.x 需 ≥ 24.22.3、25.x
  不支持、26.x 需 ≥ 26.13.1、27+ 支持；不支持时向 stderr 输出当前版本（如 `v24.18.0`）
  与 `nvm use 24.22.3` 提示并 exit 1，不会带着旧 Node 进入 rc.1 宿主。
- **注意预发布版**：dsh 的 `next` dist-tag 是 release candidate，`latest` 可能更旧；
  安装时显式带版本或 `@next`，别让 `npm i -g @deepseek-ai/dsh` 装回旧版。
- **rc.1 支持范围**：rc.1 宿主上实际验证到的是「隔离前缀安装 + 最小 profile headless
  启动并渲染 + 退出码 0」（`dsh --version` = `0.3.0-rc.1`，peer 全绑 rc.1；冷/热启动
  `boot-complete` → `quit code=0` → `nvim-exit code=0`），以及 rc.1 声明下的类型编译与
  三处消费面适配：`/mcp` 工具枚举改用 `tools.getAll(scope)`（旧宿主回退
  `schemas(agent)`）、`/mcp probe` 优先 `mcpManager.probeFromClient(name, signal)`
  （旧宿主回退 `probe(name, { signal })`）、`/sessions` 标题改用
  `sessionProjections.getProjectionsFromCache(header, ['title'], ...)`（旧宿主回退
  `cachedSnapshot`，再回退 `header.title`）。**没有**做真实模型对话（隔离 `DSH_HOME`
  无 API key），也没有在 rc.1 宿主上逐项重跑子代理 / AgentTeam / worktree / MCP 的能力
  smoke——这些 smoke 是结构化桩。逐项差异、支持矩阵与未验证项见
  [docs/RC1-ADAPTATION.md](./docs/RC1-ADAPTATION.md)。
- **混合 peer 的风险**：若用 rc.1 宿主去启动一个由旧版插件组成的完整 profile
  （插件从 profile 树之外的目录链接进来），profile 作用域的模块路由不覆盖那些包，
  插件实际解析到的 `@deepseek-ai/*` 可能是旧拷贝（rc.4 / rc.2 等）。这种组合只能证明
  「rc.1 的 launcher/宿主能起 TUI」，**不能**证明 peer 已全量绑到 rc.1；rc.1 的全绑定
  验证用的是只含 `@deepseek-ai/dsh-base@0.3.0-rc.1` + `dsh-nvim-tui` 打包产物的最小
  profile（安装时用 `--legacy-peer-deps`，避免 npm 把 `>=0.3.0-rc.1 <0.4.0` 解析成更新
  的 rc 版并覆盖 `dsh-base` 钉住的 rc.1）。
- **rc.1 宿主上 TUI 可用的能力**：`/mcp` 的 MCP 管理（状态 / 重启 / 探测）与工具清单
  （适配 rc.1 工具注册表）、`/worktree` 的 Git worktree 创建 / 列出 / 进入 / 退出 /
  恢复 / diff（含 `--fetch`）、`/subagents` 与 `/team` 的子代理目录 / 续聊与共享任务板
  ——这些是既有 TUI 入口在 rc.1 宿主上的继续可用；rc.1 新增的 worktree
  `enter`/`exit`/`fetch` 已接入 `/worktree new --fetch` / `/worktree enter <名称>` /
  `/worktree exit`（旧宿主缺方法时明确提示，不崩溃），子代理对话窗的按用户选模型已接入
  `/model <provider/model>`（调 `subagents.selectModelByUser`，旧宿主回退 `selectModel`），
  容量查询 API 尚未接入 TUI。
- **rc.3 支持范围**：rc.3 宿主上实际验证到的是「隔离前缀安装（`node_modules/.probe-030rc3`）
  + 最小 profile（`@deepseek-ai/dsh-base@0.3.0-rc.3` + `dsh-nvim-tui` 打包产物）headless
  启动并渲染 + 退出码 0」（`dsh --version` = `0.3.0-rc.3`，peer 全绑 rc.3 /
  `@deepseek-ai/cordis` 4.2.1；`boot-complete` → `quit code=0` → `nvim-exit code=0`），
  以及 rc.3 声明下的 path-mapped 类型编译（exit 0）。rc.1 → rc.3 对 TUI 消费面**没有
  breaking**：devDependencies 的 14 个 `@deepseek-ai/dsh-*` + `cordis`（15 个
  `@deepseek-ai/*`）中 13 个 `lib/` 逐字节一致（12 个 `dsh-*` + `cordis` 4.2.0 → 4.2.1），
  `dsh-tools` 与 `dsh-session-projection` 只有注释改动。
  唯一新增 API 是 `dsh-user-questions` 的超时面——两条路径 **TUI 都已接入**：
  - **blocking `timeout: { id }`**（宿主 `ask({ timeoutMs })` 下发，配 `watchTimeout` /
    `holdTimeout`）：带 `timeout.id` 的提问在浮窗第一行显示 `超时倒计时: m:ss` 并在页脚给出
    `[h] 保持`，按 `h` 经 `dsh-questions-hold` 调 `holdTimeout`，只有宿主返回 `true` 才显示
    「已保持（不会超时）」（返回 `false` 不误报）；回答 / 取消 / 请求 abort 时停止 watcher，
    **超时到期 / 请求 abort 时 runner 先静默关闭浮窗（`questions_close_silent`，不误发
    answered / cancelled）再推进队列**；宿主没有 `userQuestions` 服务或 `watchTimeout`、请求
    不带 `agent`（无法 watch）时不显示超时 UI（不显示无效的 `[h]` 提示 / 键位）；`holdTimeout`
    缺失时只显示倒计时。
  - **timed `wait: { callId, timed: true }`**（`ask_user_question` 带 `timeout>0` 的前台等待，
    配 `attachWait(agent, callId, signal)` 流）：打开流即 claim（暂停宿主 deadline），首帧
    `{ remainingMs }` 驱动同一套倒计时（`mode: 'timed'`、`canHold`），本地每秒递减；按 `h`
    **保持 claim**（不调 `holdTimeout`、不释放 attach 流）、本地倒计时停止并显示「已保持（不会
    超时）」，回答仍正常返回 answers；倒计时到 0 且未保持时 Lua 发
    `dsh-questions-timeout-expired` → runner abort attach 流释放 claim，宿主按自身 deadline
    结算为 pending、请求 `signal` abort → 静默关闭浮窗（行显示 `等待超时…`，**不留 `0:00`**）；
    回答 / 取消 / 请求 abort 都会 abort attach 流并清理；`attachWait` 缺失 / 抛错 / 无首帧 /
    无 `agent` 时降级为旧界面（不崩）。blocking 倒计时到 0 **不**发该通知（行为不变）。
  - **无 `timeout` / `wait` 的旧请求行 / 页脚 / 键位完全不变**。smoke 用 fake 宿主服务 +
    真实队列 ops + headless nvim 覆盖两条路径（attachWait 参数 / 首帧 0:20 倒计时 / 本地递减 /
    `h` 保持 claim / 到期释放 claim + 静默关闭 / 回答取消 abort 清理 / 缺失与无首帧降级 /
    blocking 回归），**没有**在真实 rc.3 宿主上驱动过端到端超时（blocking 或 timed wait，见
    RC3-ADAPTATION 的验证边界）。
  **没有**做真机模型对话（隔离 `DSH_HOME` 无 API key），也没有在 rc.3 上
  逐项重跑子代理 / AgentTeam / worktree / MCP 的能力 smoke；完整 profile 未在 rc.3 上验证。
  rc.3 的账号导出导入 / 子代理选模 / MCP 登录与导入入口已在 TUI 接入：`cordis.patch.yml`
  新增 `connection` 与 `deepseek-chat-import` 行后，rc.3 隔离 profile 的 `--dump-config`
  与 headless 启动 exit 0（补 `workspace` 行后 `deepseekChatImport` / `workspaceRegistry`
  服务就绪；`mcp-manager` 与 `dsh-client-ui-connectors` 也实测可挂载，本版起与
  `dsh-experimental-worktree` 一起默认写入 bundle patch，见下条）；真实账号导出导入 /
  MCP OAuth 授权未跑 E2E。逐项差异、支持矩阵与未覆盖项见
  [docs/RC3-ADAPTATION.md](./docs/RC3-ADAPTATION.md)。
- **rc.5 默认挂载 worktrees / mcpManager / connectors**：`cordis.patch.yml` 新增三行
  `nvim-tui-worktrees`（`@deepseek-ai/dsh-experimental-worktree`）、
  `nvim-tui-mcp-manager`（`@deepseek-ai/dsh-mcp-manager`，`config.servers: {}`）、
  `nvim-tui-connectors`（`@deepseek-ai/dsh-client-ui-connectors`），行 id 统一
  `nvim-tui-` 前缀，避免与官方 `dsh-web-app` 的 `mcp-manager` / `client-ui-connectors`
  等行重复。rc.5 真实 `nvim-tui` profile 等价副本
  （`node_modules/.probe-030rc3/rc5-verify`）上实测：`--dump-config` exit 0 且三行进入
  组合；只读探针 overlay 报 `worktrees` / `mcpManager` / `connectors` 三服务 PRESENT
  （`create/enter/exit`、`startAuthorization/signOut/list`、
  `scanImports/importServers` 均为 function）；headless 启动 exit 0（`boot-complete` →
  `quit code=0` → `nvim-exit code=0`），stderr 只有既有的 `dsh-chat-interaction@0.2.1`
  版本不兼容跳过警告，无 failed activation。真实 TUI 会话命令级 E2E
  （`node_modules/.probe-030rc3/rc5-verify/cmd-e2e/report.json`）跑通 `/worktree
  new|list|exit`（浮窗分行显示）、`/changes stage|commit`、`@` 插件候选菜单（20 个插件）、
  `/mcp import` 候选扫描（picker 后取消）、`/mcp login|logout` 不存在 server 报错与
  `/import deepseek` 无工作区提示。**未**验证：真实 DeepSeek 账号导出导入、MCP OAuth 授权
  成功、Codex·Claude 配置真正导入、子代理 `/model` 命令级 E2E、`/worktree --fetch` 与
  `/changes unstage|discard` 真机执行（均只有 fake smoke / 结构化桩）。
- **rc.3 的 CUA（电脑操作）不是 TUI 功能**：rc.3 把原来的可选实验 bundle
  `@deepseek-ai/dsh-cua-bundle` 退役，CUA 折进 Web 组合 `@deepseek-ai/dsh-web-app`
  （`cua.patch.yml` 的 `ui-cua` 行 `enabled` 默认 true），旧 profile 由 `dsh-app-boot`
  迁移补写 `ui-cua.config.enabled: true`。CUA 的**实时预览**（自动化窗口画面）、**窗口边框 /
  虚拟指针动画**、**应用授权倒计时**（`approvalTimeoutMs`，只在挂 `ui-cua` 的 Web / Desktop
  组合里生效）、Plugins → Computer use 设置页都是 Web / Desktop / 原生 overlay 面，**TUI
  不支持也不伪装**；最小 TUI profile（`dsh-base` + `dsh-nvim-tui`）不挂 `ui-cua`，所以没有
  CUA 运行时与开关。CUA 的工具本体（`cua` / `cua_run_code`）就是普通工具调用，TUI 走通用
  工具卡、没有特判（**没有**在 rc.3 上亲测 CUA 工具）。
- **Web / Desktop 专属变化不是 TUI 功能**：代码审阅页（Web Forge 代码评审页）、
  Web 远程（二维码登录 / 私密登录链接 / owner 批准的浏览器配对）、会话状态面板与
  已读未读提醒、DeepSeek 官网会话导入的 Web 设置对话框 / ZIP 上传 UI、语音输入 / 朗读、
  Web 插件市场 Discover 页（`plugin_market` 工具）、Timeline、`/side` 右侧栏、
  IM 连接器（飞书 / 企业微信 / 钉钉等）与 MCP 连接器 UI、
  Office 预览（Desktop 原生
  只读预览 / Web 侧栏文档预览）、Desktop 更新渠道，都属于 Web / Desktop 或发布链路
  （另含 LiveShare、Windows 安装器等）。TUI 不提供这些入口，也不声称支持；TUI 自己的
  `/market` 是本地插件管理、`/preview` 对 Office 文件用系统程序打开，都不是上述
  Web / Desktop 页面。TUI 的 `/import deepseek` 走宿主 `deepseekChatImport` 的账号导出
  路由（不提供 ZIP 上传 UI）；`/mcp import` 走宿主 `connectors` 服务导入 Codex / Claude
  Code 的 MCP 配置（不是 Web 的 Connectors 标签页）。TUI 输入框的 `@` 补全在文件与
  `@session` 引用之后加入了
  `pluginInventory` 里的已安装插件候选（按 `moduleName` 去重，插入 canonical mention
  `@[label](dsh-plugin:<package>)`，label 转义方括号，可被宿主 plugin-reference 展开；
  inventory 缺失 / 为空 / 抛错时不影响文件与 `@session` 补全）。

## 主要特性

- **Neovim 原生体验**：聊天区 / 输入窗都是普通 buffer；围栏代码块与 diff 用你的
  treesitter + 配色方案高亮。
- **流式渲染**：`·· thinking · 12.3s` 浮动活动指示；思考与工具记录收进 `<C-o>`
  右侧面板，聊天区保持全宽。工具卡、GFM 框线表格（按显示宽度对齐、超宽自动折行）、
  Claude 风格代码块。
- **转录增强**：📋 待办条与 ⚙ 任务板钉在聊天区底部（实时更新，全部完成才写入转录）、
  ⋯ 压缩检查点、↻ 重试状态行、workflow 嵌套回放、子代理思考链边跑边输出；
  PTC/code 模式的子工具调用逐条渲染，图片 offload 有提示；待办逐项更新由守卫强制
  （[说明](./docs/CONFIG.md#待办清单守卫)）。
- **文件改动**：write / edit 等工具调用自动渲染 `✎ 路径 (+N −M)` 统一 diff；
  `/changes` 汇总本会话改动，`/diff` 左右对照审阅；`/changes` 还支持本地 git 操作
  `stage <路径...>` / `unstage <路径...>` / `commit <信息>` / `discard <路径...>`
  （基于活动会话 cwd，discard 先弹确认框，取消不执行）；`/files` 打开 netrw 文件树，
  `/preview` 只读预览，`/upload` 把本地文件作为 durable 附件发送。
- **会话管理**：`/sessions` 工作区分组浏览器（`/sessions current` 只看当前项目会话）、`/fork` 分叉、`/btw` 侧问、
  `/queue` 消息队列、`/search` 跨会话搜索、`/cwd` 切换工作目录；`/outline`
  回合大纲；启动自动续上次活跃会话（类似 `claude --continue`）。
- **DeepSeek 账号导出导入**：`/import deepseek` 经 TUI bundle patch 挂载的
  `@deepseek-ai/dsh-client-connection` + `@deepseek-ai/dsh-deepseek-chat-import`，
  用 in-process `createSharedFetchHandler('/api')` + `browserPeer` 调
  `/api/deepseek-chat-import/account`（NDJSON `export/download/progress/outcome`）；
  用 `workspaceRegistry` 选目标工作区（当前工作区高亮），显示进度/结果并刷新
  `/sessions`；缺服务 / 失败 / 超时明确提示，不伪造成功。需要宿主有 `dsh-workspace`
  行（`workspaceRegistry`）；真实账号导出导入未跑 E2E。
- **子代理与工作流**：`/subagents` 目录 + 对话窗（边跑边看，可续聊 continuable
  子代理）；对话窗输入 `/model <provider/model> [reasoningEffort]` 调
  `subagents.selectModelByUser`（旧宿主回退 `selectModel`）切换该子代理模型，不发给
  子代理；`/workflow` 查看阶段树。
- **Worktree**：`/worktree new|list|enter|exit|restore|diff` 走 TUI bundle patch 默认
  挂载的 `@deepseek-ai/dsh-experimental-worktree`（`worktrees` 服务；`new --fetch`
  先拉取指定远端分支再创建）；缺服务时明确提示，不崩溃。
- **MCP 授权与导入**：`/mcp login <server>` 调 `mcpManager.startAuthorization` 并显示
  授权 URL/阶段（`/mcp status` 同步显示），`/mcp logout <server>` 调 `signOut`，
  `/mcp import` 在 `connectors` 服务可用时扫描 Codex / Claude Code 的 MCP 配置并用
  `importServers` 逐项显示结果；缺 `mcpManager` / `connectors` 服务时明确提示（本版起
  TUI bundle patch 默认挂载 `nvim-tui-mcp-manager` / `nvim-tui-connectors`，rc.5 真实
  `nvim-tui` profile 等价副本验证服务就绪）。
- **多模态识图**：原生 image 直发；当前模型不支持图像时自动临时切到官方识图模型，
  回合结束切回。`<C-v>` 读剪贴板图片、`/image` 指定文件。
- **DeepSeek 账号登录与默认模型**：`/account login` 复用官方账号插件，经 TUI 挂载的
  loopback `dsh-host-webserver` 回调完成浏览器授权；登录成功后按官方等价规则初始化
  默认模型（已配置第三方 API Key 时保留当前默认，已保存的账号模型与 reasoningEffort
  仍可用则保留）；`/models` 与 `/model` 对 `deepseek-account` 使用宿主动态模型目录。
  详见 [docs/ACCOUNT-LOGIN.md](./docs/ACCOUNT-LOGIN.md)（自动化 smoke 用 fake 宿主，
  真实浏览器登录需手工验证）。
- **输入效率**：`@` 文件 / `@session` / 已安装插件引用（`dsh-plugin:` canonical mention）；
  `/` 命令补全（含宿主与插件注册的命令）；
  精确短语走自然语言命令，模糊语句交给模型判断是否执行（`tui_command` 工具）。
- **模型与状态栏**：模型 · effort · 缓存命中 · 上下文占用 · TTFT / tok/s · 成本 ·
  权限模式 · 排队 / jobs / 待办；`/difficulty` 按任务难度自动选模型。
- **扩展与生态**：`/market` 插件市场（安装 / 更新 / 热启停）、`/plugin` 直装；
  `/cordis` 检查动态 Cordis 插件；[EXT-API](./docs/EXT-API.md) 允许其他 dsh 插件
  和 nvim 插件在 TUI 内渲染 UI、订阅会话事件。
- **可定制**：`/theme` 预设或自定义高亮组、`/density`、`/layout`、`/whale`、
  `/glance`；`/locale zh|en` 切换界面语言。

## 键位

聊天区 normal 模式下 `j` / `k`、`/` 搜索、`n` / `N`、`gg` / `G`、`y` 等原生操作
都可用。运行中发送的消息会排队到当前回合结束（状态栏 ⏳ 计数，`/queue` 管理）。

| 键 | 作用 |
|---|---|
| `Enter` | 发送消息（输入窗聚焦时自动处于 insert 模式） |
| `<C-CR>` | 输入换行（窗口高度 1–6 行自适应） |
| `<C-e>` | 全屏输入：`Enter` 换行，`Esc` 进命令模式；命令模式下回车发送、`q` 丢弃 |
| `↑` / `↓` | 行尾循环输入历史（可恢复草稿） |
| `/` | 命令补全浮窗（`Tab` / `<C-n>` 切换，`Enter` 补全或执行） |
| `@` | 文件 / 会话引用补全 |
| `<C-v>` | 剪贴板读图（macOS），随消息发送 |
| `<C-c>` | 停止当前回合（同 `/stop`） |
| `<C-o>` | 展开 / 收起活动面板 |
| 审批浮窗 `y` / `a` / `n` | 允许一次 / 总是允许 / 拒绝 |
| 提问浮窗 `j` `k` / `Space` / `Enter` | 移动 / 多选 / 确认 |
| `<C-q>` / `:qa` | 退出（`:qa` 直接退 nvim，runner 随之退出整个 dsh） |
| `<Esc>` / `j` `k` | 回到 normal 模式 / 滚动聊天区 |
| 扩展卡片 `1-9` / `Enter` | 触发卡片动作 / 弹出动作菜单 |

## 斜杠命令

输入 `/` 弹出补全，`/help` 查看全部。常用命令：

| 分组 | 命令 |
|---|---|
| 会话 | `/sessions` `/new` `/fork` `/btw` `/queue` `/compact` `/cwd` `/search` `/schedule` `/terminal` `/upload` `/quote` `/subagents` `/team` `/worktree` |
| 模型 | `/model` `/models` `/effort` `/difficulty` |
| 视图 | `/panel` `/theme` `/density` `/steps` `/layout` `/whale` `/locale` |
| 运维 | `/settings` `/deps` `/doctor` `/plugins` `/market` `/plugin` `/mcp` |
| 信息 | `/help` `/status` `/context` `/cost` `/changes` `/diff` `/export` `/copy` `/stats` `/outline` `/files` `/preview` |

完整命令表（84 个内置命令，按分组）见 [docs/COMMANDS.md](./docs/COMMANDS.md)。
宿主与其他插件注册的命令也会进入补全目录，可用 `/commands` 查看。

## 配置

runner 行的 `config:` 写在 profile 的 `cordis.patch.yml`：

```yaml
- insert:
    - id: nvim-tui-runner
      name: 'dsh-nvim-tui'
      config:
        theme:
          DshTuiUser: { fg: '#7aa2f7', bold: true }
```

| 配置项 | 默认 | 说明 |
|---|---|---|
| `loadUserConfig` | `true` | 加载你的 nvim 配置；`false` 等价 `-u NONE` |
| `theme` | — | 高亮组覆盖 |
| `headless` | `false` | 无 TTY 测试模式 |
| `resumeLatest` | `true` | 启动自动续上次活跃会话 |
| `locale` | `zh` | 界面语言 `zh` / `en` |
| `todoGuard` | `true` | 待办清单逐项更新守卫 |
| `difficultyRouting` | — | 难度路由配置 |

完整配置项、环境变量、主题组、难度路由与 headless / CI 用法见
[docs/CONFIG.md](./docs/CONFIG.md)。

## 开发

```bash
npm install
npm run build    # src/（TypeScript strict）→ lib/
npm run check    # 双 tsconfig 类型检查 + 架构 / 域操作门禁
npm run smoke    # 无头冒烟：RPC 往返 + Lua 插件 + 事件渲染
npm run e2e -- "你好，请只回复：收到"   # 真模型回归（需 dsh 凭据）
```

发布用 `npm publish`；`prepublishOnly` 会依次跑 `check` → `build` → `smoke`。

本地仓库直链安装：在 profile 的 `package.json` 里把依赖写成
`"dsh-nvim-tui": "link:<仓库绝对路径>"`，`dsh.profile.bundles` 包含
`"dsh-nvim-tui"`，然后运行 `dsh plugin --profile nvim-tui install`，再用
`dsh --profile nvim-tui` 启动。

目录结构、模块分层与关键设计决策见 [docs/STRUCTURE.md](./docs/STRUCTURE.md)；
架构演进与领域划分见 [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)。

## 文档

| 文档 | 内容 |
|---|---|
| [docs/COMMANDS.md](./docs/COMMANDS.md) | 斜杠命令完整参考 |
| [docs/CONFIG.md](./docs/CONFIG.md) | 配置项、环境变量、主题、难度路由、headless |
| [docs/EXT-API.md](./docs/EXT-API.md) | 插件开放接口（Node / Lua 两面） |
| [docs/ACCOUNT-LOGIN.md](./docs/ACCOUNT-LOGIN.md) | 官方账号浏览器登录（loopback host-webserver）、默认模型规则与账号动态模型目录 |
| [docs/RC1-ADAPTATION.md](./docs/RC1-ADAPTATION.md) | dsh 0.3.0-rc.1 支持范围、rc.4→rc.1 差异与 Web/Desktop 边界 |
| [docs/RC3-ADAPTATION.md](./docs/RC3-ADAPTATION.md) | dsh 0.3.0-rc.3 支持范围、rc.1→rc.3 差异、CUA 的 Web/Desktop 边界与 user-questions 超时 API |
| [docs/RC4-ADAPTATION.md](./docs/RC4-ADAPTATION.md) | dsh 0.2.2-rc.4 支持范围与 rc2→rc4 差异（历史） |
| [docs/STRUCTURE.md](./docs/STRUCTURE.md) | 目录结构与设计决策 |
| [UPGRADE.md](./UPGRADE.md) | 宿主与插件版本升级指南 |
| [CHANGELOG.md](./CHANGELOG.md) | 版本变更记录 |
| [REQUIREMENTS.md](./REQUIREMENTS.md) | 需求基线（M0–M7 验收状态） |

## License

MIT
