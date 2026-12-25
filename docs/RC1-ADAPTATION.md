# dsh 0.3.0-rc.1 适配记录（rc.4 → rc.1）

> **结论先行**：TUI 在 **dsh `0.3.0-rc.1`** 宿主上**能启动**（隔离前缀的最小 profile
> `@deepseek-ai/dsh-base@0.3.0-rc.1` + `dsh-nvim-tui` 打包产物，peer 全绑 rc.1；headless
> 冷/热启动各一次 exit 0），rc.4 → rc.1 的 TUI 消费面有两处**删除性 breaking**
> （`ToolsService.schemas/...`、投影缓存 `cachedSnapshot`）与一处 MCP probe 入口对齐，均已
> 适配并在 smoke 中固定；Node 要求升到 `^24.22.3 || >=26.13.1`，TUI 启动时主动拒绝
> 范围外的 Node（stderr 含当前版本与 `nvm use 24.22.3`，exit 1；dsh 启动器自身不拒绝），
> Node 24.22.3 的 zstd 截断帧抛 `Z_BUF_ERROR` 也已分类为 torn → `empty`。**没有**做 rc.1
> 真机模型对话，也没有
> 在 rc.1 宿主上逐项真机重跑子代理 / AgentTeam / worktree / MCP 能力，完整 profile 未验证。
> rc.1 新增的 Web / Desktop 页面与功能（代码审阅页、Web 远程、会话状态面板与已读未读、
> DeepSeek 导入、语音/朗读、Web 插件市场 Discover 页、Timeline、`/side` 右侧栏、IM 连接器、
> Office 预览、桌面更新）**不是 TUI 功能**；TUI 的 `@` 补全只有文件与 `@session`，
> **`@` 插件引用未实现**。

- 适配日期：2026-12-14
- 目标宿主：`@deepseek-ai/dsh@0.3.0-rc.1`（npm）
- 对照宿主：`0.2.2-rc.4`（`node_modules/.probe-rc4`，上一份适配记录见
  [RC4-ADAPTATION.md](./RC4-ADAPTATION.md)）
- Node 要求：`^24.22.3 || >=26.13.1`（与 rc.1 dsh 的 `engines` 逐字一致；本次验证全部在
  Node **24.22.3** 上完成）
- 被测 TUI：`dsh-nvim-tui` `0.6.11`（工作区 `build` 后 `npm pack` 的打包产物；验证在 bump 前的
  `0.6.11` 工作树上完成，适配内容随 **v0.7.0** 发布）
- 隔离 probe：`node_modules/.probe-030rc1/`（本地诊断产物，被 `.gitignore` 忽略，不入库）

## 支持范围

| 面 | rc.1 上的状态 | 说明 / 证据 |
|---|---|---|
| `dsh --version` | ✅ 已验证 | 隔离安装 rc.1：输出 `0.3.0-rc.1`，exit 0 |
| TUI 进程 headless 启动（rc.1 宿主 + rc.1 peer 全绑定，**仅最小 profile**） | ✅ 已验证 | 冷启动 / 热启动各一次 `exit 0`；dump 有 banner（`dsh-nvim-tui 0.6.11`）/ 会话 / statusline；错误日志 `boot-complete` → `quit code=0` → `nvim-exit code=0` |
| TUI 运行时 peer 解析 | ✅ 已验证 | TUI 的 `dsh-agent` / `dsh-llm` / `dsh-tools` 均解析到 `0.3.0-rc.1`，`@deepseek-ai/cordis` 解析到 `4.2.0`；profile `npm ls` 只有 `dsh-base@0.3.0-rc.1` 与 `dsh-nvim-tui@0.6.11` |
| rc.1 类型编译（`src/` 对 rc.1 声明） | ✅ 已验证 | `tsc -p node_modules/.probe-030rc1/tsconfig.rc1.json --noEmit` exit 0，0 输出 |
| 适配后调用形状 conformance | ✅ 已验证 | `conformance-adapted.rc1.json` exit 0（`getAll(agent)`、`probeFromClient(name, signal)`、`getProjectionsFromCache(header, ['title'], { acceptLowerFormatVersion: true })`）；旧形状在 rc.1 下按预期报错（`schemas` / `cachedSnapshot` 不存在） |
| breaking 适配（`/mcp` 工具枚举、`/mcp probe`、`/sessions` 标题） | ✅ 已完成并在 smoke 固定 | 详见「已完成的适配」；smoke 同时固定 rc.1 形状与旧宿主回退形状 |
| Node 24.22.3 zstd torn → `empty` | ✅ 已验证 | smoke 在 Node 24.22.3 通过（`SMOKE PASS`）；非 zstd 内容仍 `unreadable` |
| Node 版本启动 guard | ✅ 已验证 | `src/kernel/node-version.ts` + `src/index.ts`：`^24.22.3 \|\| >=26.13.1` 范围外 exit 1（stderr 含当前版本与 `nvm use 24.22.3`）；smoke 固定 24.18.0 / 24.22.2 / 25.0.0 / 26.13.0 拒绝、24.22.3 / 26.13.1 / 27.0.0 接受；rc.1 宿主实测：Node 24.18 启动 exit 1（stderr 拒绝），Node 24.22.3 启动 exit 0 |
| 真实模型对话 | ❌ 未验证 | 隔离 `DSH_HOME` 无凭据（`DEEPSEEK_API_KEY` 未设置），dump 是首次启动引导；**不声称** rc.1 上跑过真模型 |
| 子代理 / AgentTeam / worktree / MCP 的能力级真机 smoke | ⚠️ 未在 rc.1 宿主逐项重跑 | smoke 中的 rc.1 用例是**结构化桩**（验证调用形状与回退）；实际能力交互未在 rc.1 宿主上重跑，历史基线是更早的 rc 版本 |
| 完整 profile（`engineering-suite` / `chat-interaction` 等） | ⚠️ 未验证 | 只验证了最小 profile；完整 profile 在 rc.1 上的 peer 全绑定未做 |
| TUI 可承载的宿主能力：MCP 管理（`/mcp` 状态 / 重启 / 探测）与工具发现、worktree（`/worktree`）、子代理（`/subagents` / `/team`） | ✅ 保留并适配 | 既有 TUI 入口；rc.1 接口形状检查通过，`/mcp` 的工具枚举与 probe 已对齐；rc.1 新增的 worktree `enter`/`exit`/`fetch`、子代理 `capacityOf`/`selectModel`/`selectModelByUser` **未接入 TUI** |
| 代码审阅页（Web Forge 代码评审页） | ❌ 非 TUI | Web Client 页面；TUI 的 `/diff`、`/changes` 是本地 diff 审阅，不是该页面 |
| Web 远程（二维码登录 / 私密登录链接 / owner 批准的浏览器配对） | ❌ 非 TUI | `dsh-client-remote-connection` 属 Web/Desktop |
| 会话状态面板与已读未读提醒 | ❌ 非 TUI | `dsh-client-ui-session-status` 是 Web Client 的状态表（基于 Host 阅读记录）；TUI 的状态栏 / 待办条是自己的实现 |
| DeepSeek 官网会话导入 | ❌ 非 TUI | rc.1 仍只有 Web 入口（设置 → 通用）；可选 bundle 已从 `OPTIONAL_BUNDLES` 退役，Web 组合自行挂载其行；TUI 无导入命令 / API |
| 语音输入 / 朗读 | ❌ 非 TUI | `dsh-experimental-client-ui-voice-input`、`dsh-read-aloud` / `dsh-client-ui-read-aloud` 是浏览器 / 语音服务能力 |
| Web 插件市场 Discover 页（`plugin_market` 工具） | ❌ 非 TUI | `dsh-client-ui-plugin-market` / `dsh-plugin-market` 属 Web 插件页与 Web profile；TUI 的 `/market` 是独立的本地插件管理（GitHub 星标目录 + install/update），不是 Discover 页 |
| Timeline | ❌ 非 TUI | `dsh-timeline` 是 Web 可选 bundle（任务树 / 进度条 / 定时报告）；TUI 的待办条 / 任务板 / `/outline` 是另一套实现 |
| `/side` 右侧栏 | ❌ 非 TUI | `dsh-client-ui-sidebar-right` 是 Web Client 的每会话停靠面与 tab 框架 |
| IM 连接器（飞书 / 企业微信 / 钉钉等）与 MCP 连接器 UI | ❌ 非 TUI | `CONNECTOR_BUNDLES`（`dsh-feishu`、`dsh-wecom`、`dsh-dingtalk`、`dsh-tencent-meeting`、`dsh-notion`、`dsh-tencent-docs`、`dsh-linear`）与 `dsh-client-ui-connectors`（Web 插件页连接器 tab、MCP 连接器管理）属 Web/Desktop；TUI `/mcp` 只做本机 inventory / 配置查看 / 状态 / 重启 / 探测，没有连接器账号授权 UI |
| Office 预览 | ❌ 非 TUI（rc.1 的桌面 / 侧栏预览） | `dsh-office-frame-forwarding-bundle` 只在 Desktop 渲染（`DESKTOP_ONLY_BUNDLES`），Web 侧栏预览是 `dsh-client-ui-sidebar-documentpreview`；TUI 的 `/preview` 对 Office 文件仍用系统程序打开（既有行为，不是 rc.1 的桌面预览） |
| 桌面更新渠道（stable / development / nightly、settings v1 迁移） | ❌ 非 TUI | Desktop 专属 |
| `@` 插件引用 | ❌ 未实现 | TUI 输入框的 `@` 补全只覆盖文件与 `@session`；不声称支持插件引用 |
| LiveShare 分享 | ❌ 非 TUI | 浏览器 / 桌面能力，同 rc.4 结论 |

## 依赖锚点变更

| 位置 | 之前（rc.4 锚点） | 现在（rc.1 锚点） |
|---|---|---|
| `peerDependencies.@deepseek-ai/dsh-agent` | `>=0.2.2-rc.4 <0.3.0` | `>=0.3.0-rc.1 <0.4.0` |
| `peerDependencies.@deepseek-ai/dsh-llm` | `>=0.2.2-rc.4 <0.3.0` | `>=0.3.0-rc.1 <0.4.0` |
| `peerDependencies.@deepseek-ai/dsh-tools` | `>=0.2.2-rc.4 <0.3.0` | `>=0.3.0-rc.1 <0.4.0` |
| `engines.dsh` | `>=0.2.2-rc.4 <0.3.0` | `>=0.3.0-rc.1 <0.4.0` |
| `engines.node` | `>=24.9` | `^24.22.3 \|\| >=26.13.1` |
| `devDependencies`（15 个 `@deepseek-ai/dsh-*`） | `0.2.2-rc.4` | `0.3.0-rc.1` |
| `devDependencies.@deepseek-ai/cordis` | `~4.1.0` | `~4.2.0`（rc.1 包的 peer 即 `~4.2.0`，probe 闭包解析到 4.2.0） |
| `package-lock.json` | rc.4 各包 | rc.1 各包；无 `0.2.2-rc.4` 残留，同一命令重跑幂等（sha256 前后一致） |

注意：仓库根 `node_modules` **尚未重装**（当前仍是 `0.2.2-rc.1`，未执行 `npm ci`），lock
已锁 `0.3.0-rc.1`。`npm run build/check/test` 是「既有旧声明 + 结构适配」下跑的；rc.1 类型
由 probe tsconfig 单独证明，rc.1 运行时由隔离 profile 证明（见下）。

## 验证环境与复现

```bash
# 隔离宿主（仓库内前缀，不污染全局）
npm --prefix node_modules/.probe-030rc1 install @deepseek-ai/dsh@0.3.0-rc.1
node node_modules/.probe-030rc1/node_modules/@deepseek-ai/dsh/lib/bin.js --version   # 0.3.0-rc.1

# Node 24.22.3 下的仓库门禁
source ~/.nvm/nvm.sh && nvm use 24.22.3
npm run build && npm run check && npm test
bash scripts/standards-check.sh --quiet

# 类型探针（rc.1 声明）
node_modules/.bin/tsc -p node_modules/.probe-030rc1/tsconfig.rc1.json --noEmit
node_modules/.bin/tsc -p node_modules/.probe-030rc1/tsconfig.conformance-adapted.rc1.json

# 最小 profile（dsh-base@0.3.0-rc.1 + dsh-nvim-tui 打包产物）headless 启动
bash node_modules/.probe-030rc1/evidence/runtime/run-boot.sh   # exit 0（冷/热证据在 cold-run/ warm-run/）

# Node guard 运行时（scratch home 里用新 tarball 覆盖 dsh-nvim-tui 的 lib）
#   Node 24.18 → exit 1（stderr 含 v24.18.0 与 nvm use 24.22.3）
#   Node 24.22.3 → exit 0（headless dump 正常）
# 证据：evidence/nodeguard/rc1-node24.18-*.log、rc1-node24.22.3-*.log、rc1-dump-node24.22.3.txt
```

注意：`dsh-nvim-tui` 的发布包 `files` 不含 `scripts/`，所以最小 profile 的安装目录里
**没有** `scripts/smoke.ts`（在该目录执行 `node scripts/smoke.ts` 会 `MODULE_NOT_FOUND`）；
`scripts/smoke.ts` 在仓库根以 Node 24.22.3 执行（`npm test`），rc.1 宿主上的 guard 行为
用上面的 scratch 最小 profile 单独验证。

证据文件（都在 `node_modules/.probe-030rc1/` 下，属于本地诊断产物，被 `.gitignore` 忽略）：

- `evidence/SUMMARY.md`（探针阶段快照：主检查 / 对照 conformance / 声明级 diff）
- `evidence/ADAPTATION-rc1.md`（适配落地证据：锚点、三处适配、smoke、门禁）
- `evidence/AC-002-runtime.md`（rc.1 真机启动证据：环境、解析、profile 构建、dump/日志）
- `evidence/diff/*.diff`（9 个包的 rc.4 → rc.1 声明级 diff：`dsh-tools`、`dsh-session`、
  `dsh-session-projection`、`dsh-agent`、`dsh-subagent`、`dsh-llm`、`dsh-agent-preset`、
  `dsh-scope`、`dsh-typert-protocol`）
- `evidence/service-member-diff.txt`（服务成员增删：`getListMetadata`、`archiveAllSessions`、
  `setPreset`、`host`、`openChatHistoryExport`、`submit`、`remoteList` 等）
- `evidence/runtime/`（最小 profile 的 `npm ls`、`dump-config`、解析证据、冷/热运行
  `exit-code.txt`、`dump-tui.txt`、`nvim-tui-errors.log`）

关于 Node 门槛：`engines.node` 写成 rc.1 要求的 `^24.22.3 || >=26.13.1`，**dsh 启动器
本身不拦截旧 Node**（Node 24.18 下 `dsh --version` / `--dump-config` 仍退出 0），所以
TUI 在 `src/index.ts` 的 `apply()` 里加了启动 guard：`--help` / `--version` / 未知参数
处理之后、`createApp` / boot 之前检查 `process.versions.node`，不在 `^24.22.3 ||
>=26.13.1` 范围时向 stderr 输出当前版本与 `nvm use 24.22.3` 提示并 `exit(1)` 后 return
（`--help` / `--version` 仍在 guard 之前照常工作）。判定逻辑在纯 helper
`src/kernel/node-version.ts` 的 `nodeVersionSupported(v)`：24.x 需 ≥24.22.3、25.x 拒绝、
26.x 需 ≥26.13.1、27+ 支持；smoke 固定了这些边界。本次全部证据在 Node 24.22.3 上采集。
仍不要在 Node < 24.22.3 上使用 rc.1 —— guard 只保护 TUI 自身的启动路径，不改变
launcher 的行为。

## rc.4 → rc.1 API diff（TUI 消费面）

### 1. tools / 工具注册表（breaking）

`@deepseek-ai/dsh-tools` 的 `ToolsService`：

- **删除**：`schemas(scope?, toolSet?)`、`definitions(...)`、`executable(...)`、
  `resolve(context)`、`setExecutor(...)`；`register(definition, options?)` 的第二参数
  `ToolRegistrationOptions` 移除（rc.1 的 `register(tool)` 只接收一个参数）。
- **新增**：`get(name, scope?)`、`getAll(scope?)`、`include(registry)`、`setRoot(registry)`、
  `setHosts(registry)`；`getAll` 返回 `readonly ToolDefinition[]`（含 `name`）。
- **新包**：`dsh-tool-registry-native` / `dsh-tool-registry-ptc` 作为根注册表；新增
  `AgentToolRegistry`（按 Agent `set(agent, names)` 控制可见工具）与 `ToolGuidance`。
- **TUI 影响**：`src/commands/commands/mcp.ts` 原调用 `tools.schemas(agent)` 是真实
  TS2339（conformance 在 rc.1 下复现）。已改为 `ToolRegistryRead` + `toolNamesOf()`：
  `getAll(agent)` 优先，回退 `schemas(agent)`，都没有时返回空列表；`/mcp`、`/mcp tools`、
  `/mcp resources` 都走此入口。`tui_command` 的单参数 `register(defineTool(...))` 不受影响。

### 2. MCP / `dsh-mcp-manager`

- rc.4 → rc.1 的变化集中在**授权与内部拆分**：新增 OAuth 授权入口
  `startAuthorization(name)` / `cancelAuthorization(name, id)` / `signOut(name)`、
  `whenSettled(signal)`；`McpManagedServerEntry` 等 entry 类型移到 `entry.d.ts`；
  `McpClientHost` 拆出；`list()` / `restart(name)` / `probe(name, options?)` /
  `probeFromClient(name, signal)` 都保留。
- `probeFromClient` 在 rc.4 与 rc.1 都注册为 Remote `mcpManager/probe` 的实现（调用方
  持有 `AbortSignal`）；`probe(name, { signal })` 是服务上的低层方法，两版都存在。
- **TUI 适配**：`src/kernel/agent-extra-types.ts` 把 `probeFromClient` 与旧 `probe` 都
  声明为可选；`src/commands/commands/mcp.ts` 的 `probeServer()` 优先
  `probeFromClient(name, signal)`，回退 `probe(name, { signal })`，两者都缺失时报
  「宿主不支持 MCP probe」（走既有 catch 显示失败，不崩溃）。这是**入口对齐**，
  不是删除性 breaking。
- Web/Desktop 的连接器能力（`dsh-client-ui-connectors`、`dsh-mcp-account`、`CONNECTOR_BUNDLES`
  里的飞书 / 企业微信 / 钉钉等）是 Web 插件页 UI 与连接器账号，**不在 TUI 的 `/mcp` 内**。

### 3. session-projection / Session state（breaking）

`@deepseek-ai/dsh-session-projection(-cache)`：

- **删除**：`SessionProjectionRegistry` 与 `SessionProjectionCache` 的 `cachedSnapshot`；
  投影的 `checkpoint` / `restore` / `restoreFloor` / `viewCheckpoint` / `hydrate`；
  `evaluateState`、`ProjectionCheckpoint` / `ProjectionCheckpointRow`；
  `cachedPredecessorTitle(header)`；`sessionProjectionCache` 不再暴露读取门面（`cachedSnapshot`、
  `cachedPredecessorTitle`、`hydratePrepared`、`coldSnapshot` 均移除，只保留
  `checkpointRowsFor(data)` / `checkpointRowsForHeader(header, options?)` / `write(session)`）。
- **新增 / 迁移**：`sessionProjections.getProjectionsFromCache(header, keys?, options?)`
  （零 I/O 解码读取；`acceptLowerFormatVersion` 默认 `false`，`true` 时接受更低 Session
  格式版本写下的记录；Session list 与 `list_session` 只读 `title`）；
  `getProjections(subject, keys?)` 为热读；`snapshot` / `snapshotData` 保留但标记弃用并
  转调 `getProjections`；注册的 Session 状态从投影注册表迁入 `ctx.sessionData`
  （`register` 返回 handle，`getState` / `getStates` / `getStatesFromCache`）；投影单元
  `apply` 抛错时停在已接受的事件处，`ProjectionSnapshot` 用新增的 `meta` / `error` 报告；
  投影变更通知按被驱动事件逐帧发布并带 watermark；`sessionProjections` 注入 `sessionData`，
  没有 provider 时不激活。存储行改为 `{ ver, seq, val }` 形状（`stateVersion` 计）。
- **TUI 影响**：`src/sessions/index.ts` 原用 `sessionProjectionCache ?? sessionProjections`
  的 `cachedSnapshot(h, ['title'])`，是真实 TS2339。新增
  `src/sessions/projection-title.ts` 的 `cachedSessionTitle(services, header)`：
  1. 任一服务有 `getProjectionsFromCache` → `(header, ['title'],
     { acceptLowerFormatVersion: true })?.values.title`（rc.1 面）
  2. 否则任一服务有旧 `cachedSnapshot(header, ['title'])` → `.values.title`（旧宿主面）
  3. 都读不到 → `undefined`（调用方回退 `header.title`）
  每步 fail-soft（单面抛错只跳过，不影响下一面）。`refreshHistory` 同时传
  `sessionProjections` 与 `sessionProjectionCache`，rc.1 / rc.4 两代宿主都能把重命名标题
  带进 `/sessions`；rc.1 的 cache 只有 `checkpointRowsForHeader` 也不影响。
- **未改的 TUI 读取**：`projectionValue()` 走 `sessionProjections.snapshot(session, [key])`
  （rc.1 仍保留但已弃用）并回退 `stateOf`；本次未改。未来宿主若移除 `snapshot`，这里需要跟进
  （列入未验证/风险）。

### 4. agent / session / fork / model catalog / list_agents

- **`dsh-session`**：`Session` 与 `SessionStore` 由 class 改为 interface（实现在新包
  `@deepseek-ai/dsh-session-store`，`ctx.sessions` 仍由该插件提供）；`sessions.fork()` 删除
  （Remote `session/fork` 仍在）；事件表比对：TUI 消费的 38 个事件名在 rc.1 全部仍存在；
  `SESSION_FORMAT_VERSION` 在 rc.4 与 rc.1 都是 **4**（无需数据迁移）。新增
  `SessionDataService`（`ctx.sessionData`）与持久化实现
  `@deepseek-ai/dsh-session-data-persisted`。
- **`dsh-agent`**：`Agent` / `AgentHandle` / `AgentOptions` 形状未变。新增
  `CreateAgentOptions.parentSource: { sessionId, endSeq }`（fork 共享父前缀）、
  `AgentRegistry.createFromData(...)`、`foldConsumedWorkForEvent(...)`；
  `meta.origin` 从 `'subagent'` 放宽为 `SessionOrigin`。
- **fork（TUI `/fork`）**：rc.1 的 Agent 工厂新增 `parentSource`（可选）与 `createFromData`；
  TUI `/fork` 仍走 `agents.create({ sessionId, seed, inheritedEventCount, meta.isSeeded })`
  （rc.4 起就是这条 alpha.4 契约），不调用被删的 `sessions.fork()`；本次未改，rc.1 声明下
  可编译。
- **model catalog**：`LlmResolvedModelInfo` 在 rc.4 → rc.1 逐字相同；`LlmService` 方法与
  新增并存（TUI 用 `listProviders` / `listConfigurableProviders` / `resolveModelInfo`
  以及 settings 段解析模型目录，不依赖 Web 的 `models` Remote namespace）。
- **`list_agents`**：模型工具的结构化结果从成员数组改为 `{ running, limit, agents }`
  （升级指南 v0.2.2-rc.5）；文本结果前置容量行。TUI 不调用该工具（`/subagents` 走
  `subagents.listDescendants` + 父日志 `subagent/catalog` + 持久化 header 兜底；
  `subagents.listChildren` 在 rc.4 / rc.1 都是独立函数，TUI 的 guarded 调用不受影响），
  因此无需适配；若有外部脚本遍历 `list_agents` 结果，需改为 `result.agents`。

### 5. worktree（`dsh-experimental-worktree`，增量）

- **保留**：`create(agent, request?, signal?, onPhase?)`、`restore(agent, request, signal?,
  onPhase?)` 签名不变（`/worktree` 的创建/列出/恢复/diff 依赖它们与 `worktree` 投影）。
- **新增**：`CreateWorktreeRequest.fetch?: boolean`（先 fetch 再 pin）、`enter(agent,
  request, signal?)` / `exit(agent, signal?)`、`EnterWorktreeRequest` / `EnteredWorktree`、
  `WorktreeError` / `WorktreeErrorCode`；`CreateWorktreePhase` 增加 `fetch`；
  `cleanupOf(session, revision)` 改为 `cleanupOf(sessionId, revision)`（TUI 不调用）；
  archive 清理路径不再经 Session 沙箱（Git 以用户归档授权运行）并新增 `within()` 等内部
  整理；投影读取改走 `sessionProjections`（不再直接读缓存）。
- **TUI**：`/worktree new/list/restore/diff` 与 rc.1 兼容，无源码改动；rc.1 新增的
  `enter`/`exit`/`fetch` 在本适配报告中尚未接入 TUI（后续版本已接入 `/worktree enter
  <名称>` / `exit` / `new --fetch`，见 CHANGELOG 与 docs/COMMANDS.md）。

### 6. subagent / AgentTeam（增量）

- **保留**：`prompt` 请求/回执、`listDescendants` / `listChildren` 形状不变；`/subagents`
  与 `/team` 在 rc.1 声明下可编译。
- **新增 / 变更**：`SubagentRuntime.capacityOf(caller)`、`selectModel(childId, selection,
  authority, signal)`、`selectModelByUser(request, signal)` 与 `SubagentSelectModelRequest` /
  `Receipt`；`SubagentCapacity` 类型；`SubagentProvider.prepareContinuable()` /
  `ContinuableCreateRequest` / `ContinuableCreateSpec` 移除，改为 `continuable: true` +
  `inheritsParentContext`（父历史由 subagent 管理器 fork）；`childSessionMeta(parent, depth,
  isSeeded, preset)` 去掉 `isSeeded`；`SubagentErrorCode` 新增；`SubagentDepthError` 继承
  `SubagentError`。
- **TUI**：`/subagents` 的目录读取、`/team` 的共享任务板不受影响；rc.1 新增的容量 /
  选模型 API **未接入 TUI**。

### 7. llm（非 breaking）

- `LlmService` 方法保留并新增；`LlmResolvedModelInfo` 定义逐字相同；`ReasoningEffortId`
  导入路径从 `@deepseek-ai/dsh-llm/brand` 移到 `@deepseek-ai/dsh-llm/types`（TUI 不导入）；
  `ApiKeyCheck` / `normalizeApiKey` / `assertUsableApiKey` 等 API key 辅助从导出移除（TUI
  不导入），DeepSeek 凭证改经 `dsh-deepseek-auth` / `dsh-llm-deepseek-api-key`；
  `requiredImageOffload` 等图像预算辅助拆分/迁移；`message.ts` 的消息构造器仍是运行时值导出
  （`createUserMessage` / `createToolResultMessage` / `createAssistantMessage` /
  `createDeveloperMessage` / `createSystemMessage` / `createMessage` / `freezeMessage`）。
- **TUI 运行时 import**（`dsh-llm` 的 `createUserMessage` / `createToolResultMessage` /
  `BlockAssembler`，`dsh-agent` 的 `installModelSelection`，`dsh-tools` 的 `defineTool`）
  在 rc.1 隔离 profile 中全部解析到 `0.3.0-rc.1` 并可加载（启动证据）。

### 8. 其它服务面（`evidence/service-member-diff.txt`）

| 服务 | rc.1 变化 | TUI 关系 |
|---|---|---|
| `dsh-session-query` | 新增 `getListMetadata`；删除 `inspectSession` | TUI 的 `/search` 走 `sessionQuery` 既有接口；未调用被删方法 |
| `dsh-workspace` | 新增 `archiveAllSessions` | 未被 TUI 使用 |
| `dsh-permission-presets` | 新增 `setPreset` | TUI `/permission` 既有接口不变 |
| `dsh-working-directory` | 新增 `host`；`cwd` 上下文注入移到 `dsh-working-directory-context` | TUI `activeSessionCwd()` 走 `workingDirectory.get`，保持兼容 |
| `dsh-deepseek-account` | 删除 `rejectToken` / `resolveToken`；新增 `openChatHistoryExport` / `resolveRequestCredential` / `registerRunningTaskReport` | TUI 不调用这些方法；账号登录/用量走既有 `/account` 路径 |
| `dsh-schedule` | 新增 `submit` | 未被 TUI 使用 |
| `dsh-file-reference` | 新增 `remoteList` | 未被 TUI 使用（TUI `@` 引用是自实现） |
| `dsh-agent-preset` / `dsh-scope` | rc.4 → rc.1 声明零差异 | 无 |

### 9. 包清单变化（rc.4 → rc.1 新增，节选）

- 会话数据/存储：`dsh-session-data`、`dsh-session-data-persisted`、`dsh-session-store`、
  `dsh-session-persistence-sqlite`（可选 opt-in）。
- 工具注册表：`dsh-tool-registry-native`、`dsh-tool-registry-ptc`、`dsh-tool-document`
  （原 `dsh-tool-office` 更名 + `document_*` 工具）。
- 执行主机/环境：`dsh-exec-host`、`dsh-exec-host-ssh`、`dsh-exec-host-ssh-config`、
  `dsh-fs-exec-host`、`dsh-tool-exec-host`、`dsh-util-bwrap`（工具执行环境改名为 execution
  host；TUI 不消费）。
- Web/Desktop 功能：`dsh-client-ui-read-aloud`、`dsh-read-aloud*`、`dsh-speech-to-text*`、
  `dsh-text-to-speech*`、`dsh-experimental-client-ui-voice-input`、`dsh-timeline`、
  `dsh-client-ui-connectors`、`dsh-client-ui-connector-account`、`dsh-mcp-account`、
  `dsh-client-ui-session-status`、`dsh-client-ui-office-frame-forwarding`、`dsh-tool-session-control`
  等（均非 TUI 入口）。
- 其它：`dsh-agent-team`、`dsh-mcp-manager` 等既有包继续存在；`dsh-experimental-liveshare`
  等实验包仍在可选列表。

## 已完成的适配（代码位置）

| 文件 | 改动 |
|---|---|
| `package.json` / `package-lock.json` | 锚点前移：peer/dev/engines.dsh 到 rc.1，`engines.node` → `^24.22.3 \|\| >=26.13.1`，`cordis` → `~4.2.0`；lock 重生成（无 `0.2.2-rc.4`，幂等） |
| `src/commands/commands/mcp.ts` | 新增 `ToolRegistryRead` + `toolNamesOf()`（`getAll` → `schemas` 回退）；`probeServer()`（`probeFromClient` → `probe` 回退，缺失时明确报错）；`/mcp`、`/mcp tools`、`/mcp resources`、`/mcp probe` 全走新入口 |
| `src/kernel/agent-extra-types.ts` | `McpManagerService` 同时声明可选的 `probeFromClient(name, signal)` 与旧 `probe(name, { signal })` |
| `src/sessions/projection-title.ts`（新增） / `src/sessions/index.ts` | `cachedSessionTitle()` 三代读取（`getProjectionsFromCache` → `cachedSnapshot` → `header.title`）；`refreshHistory` 同时传 `sessionProjections` 与 `sessionProjectionCache`；每步 fail-soft |
| `src/kernel/session-health.ts` | 截断 zstd 帧抛 `Z_BUF_ERROR` 时归为 torn → `empty`；其它解压错误仍 `unreadable` |
| `src/kernel/node-version.ts`（新增） / `src/index.ts` | Node 启动 guard：`nodeVersionSupported(v)` 实现 `^24.22.3 \|\| >=26.13.1`（24.x ≥24.22.3、25.x 拒绝、26.x ≥26.13.1、27+ 支持）；`apply()` 在 help/version/unknown 之后、createApp/boot 之前检查 `process.versions.node`，不支持时 stderr 输出当前版本 + `nvm use 24.22.3` 并 exit(1) |
| `scripts/smoke.ts` | 新增 rc.1 宿主形状（`getAll` / `probeFromClient`）、标题投影三代（rc.1 / rc.4 / header 兜底）、非 zstd 内容 → `unreadable` 的对照断言；新增 Node guard 边界断言（24.18.0 / 24.22.2 / 25.0.0 / 26.13.0 拒绝，24.22.3 / 26.13.1 / 27.0.0 接受，含 `v` 前缀与不可解析输入 fail closed）；保留并加强 rc.4 旧形状断言 |
| 文档 | 本文件、`README.md`、`CHANGELOG.md`、`UPGRADE.md` |

证据：`evidence/ADAPTATION-rc1.md` 与 `evidence/AC-002-runtime.md`（本地诊断产物）。

## 未覆盖与风险（不要读成「rc.1 真机已支持」）

- **没有 rc.1 真机模型对话**：隔离 `DSH_HOME` 无 `DEEPSEEK_API_KEY`，启动 dump 停在首次
  引导；只证明「rc.1 宿主 + rc.1 peer + headless 启动 + 事件/服务接线 + watchdog dump」。
- **能力级真机 smoke 未在 rc.1 宿主重跑**：子代理 / AgentTeam / worktree / MCP / 工具错误码
  / batch append 的 smoke 断言是结构化桩或历史验证，不能据此声称这些能力在 rc.1 上真机
  交互通过。
- **完整 profile 未验证**：只验证了最小 profile（`dsh-base` + `dsh-nvim-tui`）。完整
  profile（`engineering-suite` / `chat-interaction` 等）在 rc.1 上的全绑定与启动未做；混合
  旧 peer 只能证明 launcher 能起。
- **仓库 `node_modules` 仍是旧版**（`0.2.2-rc.1`，未 `npm ci`）：`npm run build/check/test`
  用的是旧声明 + 结构适配；rc.1 类型由 probe tsconfig 单独证明，rc.1 运行时由隔离 profile
  证明。真正 `npm ci` 后应重跑 build/check/test，并确认 `lib/` 产物 diff 符合预期。
- **`projectionValue` 仍依赖已弃用的 `snapshot`**：rc.1 保留 `snapshot`（转调
  `getProjections`）所以当前可用，但后续版本可能移除；这是下一步可跟进项。
- **rc.1 新增但当时未接入 TUI 的能力**：worktree `enter`/`exit`/`fetch`（后续版本已接入
  `/worktree enter <名称>` / `exit` / `new --fetch`）、子代理
  `capacityOf` / `selectModel` / `selectModelByUser`、MCP OAuth 授权入口
  （`startAuthorization` / `signOut`）、`sessionData` 状态读取 API；本文件不声称 TUI 支持。
- **Node 门槛的来源**：`engines.node` 与 rc.1 dsh 一致；**dsh 启动器本身**在 Node 24.18
  上运行 `dsh --version` / `--dump-config` 仍 exit 0（不拦截旧 Node）；TUI 自己的
  `apply()` guard 会在 Node 范围外启动时以 exit 1 拒绝（stderr 含当前版本与
  `nvm use 24.22.3`），`--help` / `--version` 在 guard 之前处理所以不受影响。不要据此
  声称 launcher 会拦旧 Node。
- **npm 自动 peer 解析坑**：在 rc.1 宿主上安装 TUI 时，npm 默认会把 `>=0.3.0-rc.1 <0.4.0`
  解析成 registry 上更新的 `0.3.0-rc.2` 等并提升到 profile 顶层，覆盖 `dsh-base` 钉住的
  rc.1——隔离验证必须用 `--legacy-peer-deps` 并核对 `npm ls`（这次第一次安装确实出现过
  混版，已存档 `evidence/runtime/first-attempt-auto-peer-rc2/`）。
- **Web / Desktop 专属功能明确不支持**：代码审阅页、Web 远程、会话状态面板与已读未读、
  DeepSeek 导入、语音 / 朗读、Web 插件市场 Discover 页、Timeline、`/side` 右侧栏、IM
  连接器（飞书 / 企业微信 / 钉钉等）与 MCP 连接器 UI、Office 预览、桌面更新、LiveShare。
  TUI 的 `/market`、`/preview`、`/diff`、`/changes` 各有既有语义，不等于这些 Web/Desktop
  页面。
- **`@` 插件引用未实现**：TUI 输入框的 `@` 只补全文件与 `@session`，不要写成支持。
- **版本号已统一为 v0.7.0**：`package.json` / `package-lock.json` / `src/kernel/app.ts` 的
  `BUILD_VERSION` 均为 `0.7.0`（`npm version 0.7.0 --no-git-tag-version`）；本文件不替代发布说明。
