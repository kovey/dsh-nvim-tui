# Changelog

本文件记录 dsh-nvim-tui 各版本的改动与新增。版本号遵循语义化约定，
每个版本标签的附注与本表对应条目一致。

## [v0.7.2] — 2026-12-25

### 发布要点

本版收口 5 项 TUI 缺口并合入 rc.5 真机修复：`/worktree enter|exit|--fetch` 与
`/changes` 本地 git 操作、`@` 插件引用补全；`/import deepseek` 账号导入、子代理对话
`/model`、`/mcp login|logout|import`；官方账号浏览器登录（loopback `webServer` 回调）+
默认模型官方逻辑 + `/models` 账号动态目录；`/sessions current` 仅当前项目会话；以及
TUI bundle patch 默认挂载 `worktrees` / `mcpManager` / `connectors`（旧 profile 手工行需
删除）。`/worktree list` 浮窗在真实 nvim 下因条目含换行打不开的问题已修复。

**rc.5 真机验证（真实 `nvim-tui` profile 等价副本，`node_modules/.probe-030rc3/rc5-verify`；
环境 Node v26.15.0 / dsh 0.3.0-rc.5 / nvim 0.12.5，见 `out/versions.txt`）**：
`dsh --profile nvim-tui --dump-config` exit 0 且新增三行进入组合；只读服务探针
（`out/service-probe.json`）报 `worktrees` / `mcpManager` / `connectors` 全部 PRESENT
（`worktrees.create/enter/exit`、`mcpManager.startAuthorization/signOut/list`、
`connectors.scanImports/importServers` 均为 function；`pluginInventory` 140 → 143）；
headless 启动 exit 0（`boot-complete` → `quit code=0` → `nvim-exit code=0`）。真实 TUI 会话
的命令级 E2E（`cmd-e2e/report.json` + `cmd-e2e/transcript.txt`）跑通：`/worktree new` /
`list`（浮窗正常打开，branch 与 base 分两条显示）/ `exit`；`/changes stage` / `commit`
（临时 git 仓库真实暂存与提交）；`/mcp import` 扫描到 Codex 1 个 + Claude Code 3 个候选
（picker 展示后取消，profile 文件未变）；`/mcp login` / `logout` 对不存在 server 的报错
路径；`/import deepseek` 的无工作区提示；`@` 补全菜单同时列出插件（20 个）/ 文件 / 会话
候选；进程 exit 0。

**本版不声称（未验证）**：`/import deepseek` 真实 DeepSeek 账号导出导入（需真实账号凭据与
工作区，真机只验证到「没有可用工作区」提示，成功/失败路径由 fake smoke 覆盖）；MCP OAuth
授权**成功**（真机只验证 `startAuthorization` 方法存在与不存在 server 的报错，未走真实浏览器
授权流程）；`/mcp import` 的真实导入执行（真机只验证扫描候选与 picker，选择后取消；
`importServers` 成功/失败由 fake smoke 覆盖）；Codex / Claude 配置真正导入后的结果；
**子代理 `/model` 的命令级 E2E**（仅 fake smoke 覆盖）；`/worktree --fetch` 与
`/changes unstage|discard` 未在 rc.5 真机 E2E 中执行（仅 smoke）；真实模型对话与真实账号
浏览器登录（`/account login`）未跑端到端。

版本号已统一：`package.json`、`package-lock.json`、`src/kernel/app.ts` 的 `BUILD_VERSION`
均为 `0.7.2`（Node 24.22.3 `npm version 0.7.2 --no-git-tag-version`）。

### Fixed · `/worktree list` 浮窗在真实 nvim 打不开（条目含换行）

`/worktree list` 旧实现把每个 worktree 的 branch/path 与 base/repositoryRoot 拼成一个含
`\n` 的字符串作为 `show_lines_float` 的单个条目，而 `nvim_buf_set_lines` 拒绝含换行的条目
（`'replacement string' item contains newlines`），真实 nvim 上整个浮窗打不开；fake smoke
不执行 Lua，只检查 join 后的字符串，所以此前没有暴露。现在每个 worktree 拆成两条
（`●/○ <branch>  <path>` 与 `  base <sha12> · <repositoryRoot>`）；真实 rc.5 profile 的命令级
E2E `/worktree list` 已确认浮窗正常显示并可 `Esc`/`q` 关闭
（`node_modules/.probe-030rc3/rc5-verify/cmd-e2e/report.json` step `2b-worktree-list`）。

### Changed · 默认挂载 worktrees / mcpManager / connectors（rc.5 真实 profile 验证）

把 rc.5 的三个宿主服务行写进 TUI bundle patch，`/worktree enter|exit|--fetch`、
`/mcp login|logout` 与 `/mcp import` 不再依赖 profile 手工补行（AC-001 / AC-002）。

- **`cordis.patch.yml` 新增三行**（唯一 id，避免与官方 `dsh-web-app` 的
  `mcp-manager` / `client-ui-connectors` 等行冲突）：
  - `nvim-tui-worktrees` → `@deepseek-ai/dsh-experimental-worktree`（`worktrees` 服务）
  - `nvim-tui-mcp-manager` → `@deepseek-ai/dsh-mcp-manager`（`config.servers: {}`，
    `mcpManager` 服务）
  - `nvim-tui-connectors` → `@deepseek-ai/dsh-client-ui-connectors`（`connectors` 服务）
- **依赖**：`package.json` 增加三者 peer（`>=0.3.0-rc.3 <0.4.0`）与 devDependency
  `0.3.0-rc.3`；`package-lock.json` 用 Node 24.22.3
  `npm install --package-lock-only --ignore-scripts --no-audit --no-fund` 更新（未 `npm ci`；
  新增三个包及 69 个传递 / peer 依赖条目，既有条目版本不变）。
- **验证（真实 rc.5 `nvim-tui` profile 等价副本，`node_modules/.probe-030rc3/rc5-verify`）**：
  `dsh --profile nvim-tui --dump-config` exit 0 且三行进入组合；只读探针 overlay
  `service-probe` 报 `worktrees` / `mcpManager` / `connectors` 全部 PRESENT（方法
  `worktrees.create/enter/exit`、`mcpManager.startAuthorization/signOut/list`、
  `connectors.scanImports/importServers` 均为 function；`pluginInventory` 140 → 143）；
  不带 overlay 的 headless 启动 exit 0（`boot-complete` → `quit code=0` →
  `nvim-exit code=0`），stderr 只有既有的 `dsh-chat-interaction@0.2.1` 版本不兼容跳过
  警告，无 failed activation。**未**跑真实网络 E2E（MCP OAuth 授权 / Codex·Claude 配置
  导入 / DeepSeek 账号导出导入）。

### Added · DeepSeek 账号导入、子代理 `/model`、MCP 登录/登出/导入

补齐 rc.3 的账号导出导入、子代理对话按用户选模与 MCP 授权/导入入口（AC-002 / AC-003 /
AC-004 / AC-006）。

- **`/import deepseek`**：新增 `src/commands/commands/import.ts`（命令）与
  `import-format.ts`（NDJSON 解析 / 进度节流 / 文案 helper）。校验宿主装配
  `deepseekChatImport` + `connection`（+ `workspaceRegistry`）后，用
  `workspaceRegistry.list()` 列出工作区（按当前会话归属或 cwd 标 `（当前）`，picker
  选择目标）；用 `connection.createSharedFetchHandler('/api')` + `connection.browserPeer`
  向 `/api/deepseek-chat-import/account` POST
  `{workspaceId, client:{version,locale,timezoneOffsetSeconds}}`
  （`content-type: application/json`），读取 `application/x-ndjson` 的
  `export` / `download` / `progress` / `outcome` 行并节流显示进度；成功显示会话数 /
  工作区 / 略过 / 跳过 / 复用导出时间，失败（`ok:false` 的 reason/message）、HTTP 错误、
  无 outcome 中断、timeout / abort 都如实提示，**不伪造成功**；每次尝试结束（含失败）都
  调 `refreshHistory()` 刷新 `/sessions`；缺任一服务 / 无工作区 / 取消都有明确 notice。
  超时上限默认 35 分钟（`AbortSignal.timeout`，覆盖宿主默认 30 分钟导出等待）。
- **bundle patch / 依赖**：`cordis.patch.yml` 新增 `connection`
  （`@deepseek-ai/dsh-client-connection`）与 `deepseek-chat-import`
  （`@deepseek-ai/dsh-deepseek-chat-import`，`stagingDirectory:
  !!js dshHomePath('cache','deepseek-chat-import')`）两行，复用已有 loopback
  `webServer` 行；`package.json` 增加两者 peer（`>=0.3.0-rc.3 <0.4.0`）与 devDependency
  `0.3.0-rc.3`，`package-lock.json` 用 Node 24.22.3 `npm install --package-lock-only`
  更新（未 `npm ci`）。rc.3 隔离 profile（`node_modules/.probe-030rc3`）用当前
  `lib/` + bundle patch 验证：`--dump-config` 与 headless 启动 exit 0；仅两行时
  `connection` / `webServer` 服务就绪，补 `workspace` 行（`@deepseek-ai/dsh-workspace`）
  后 `deepseekChatImport` / `workspaceRegistry` 就绪（最小 profile 无 `workspace` 行时
  服务不激活，命令明确提示缺服务）；指向不存在包的行不会阻断启动（实测）。
  `mcp-manager`（`@deepseek-ai/dsh-mcp-manager`）与 `connectors`
  （`@deepseek-ai/dsh-client-ui-connectors`，id `connectors`）在 rc.3 同样验证可挂载
  （`mcpManager` / `connectors` 服务就绪，exit 0），**本版起已改为默认写入 TUI bundle
  patch**（id `nvim-tui-mcp-manager` / `nvim-tui-connectors`，另加
  `nvim-tui-worktrees`，见上方 `Changed` 条目；旧版指南建议的 profile 手工行请删除）。
- **子代理对话 `/model <provider/model> [reasoningEffort]`**：新增
  `src/subagents/model-switch.ts`；`sendToSubagent` 在 prompt 队列校验与 optimistic
  echo 之前拦截 `/model`，解析 provider/model（可选 reasoningEffort）后按 rc.3
  `subagents.selectModelByUser({childSessionId, provider, model, …reasoningEffort?},
  signal)` 切换，旧宿主回退 `selectModel(childId, selection, {kind:'user'}, signal)`；
  成功/错误都写入子代理聊天 feed（错误不伪造成功）；非法 `/model` 只提示用法、不发给
  子代理；普通消息发送、child/parent 路由与乐观回显保持不变。
- **`/mcp login|logout|import`**：`mcp.ts` 拆出 `mcp-actions.ts`（dispatcher 同步拆短以
  通过结构规范）；`login <server>` 调 `mcpManager.startAuthorization(name)`，显示
  `authorizationUrl` + phase（`starting` 时轮询 `list()` 的 `authorization`，默认最多
  8s；`/mcp status` 也展示授权阶段/URL/错误）；`logout <server>` 调 `signOut(name)`；
  `import` 在 `connectors` 服务可用时用 `scanImports()` 列出 Codex / Claude Code 候选
  （缺文件 / 不可读 / 不可导入原因 / 源中停用标记），picker 选单个或全部可导入项后调
  `importServers([{id, digest}])` 并逐项显示 imported/skipped/failed（失败带原因）。
  缺 `mcpManager` / `startAuthorization` / `signOut` / `connectors` / `scanImports` /
  `importServers` 或扫描/导入抛错都明确提示；`/mcp` 用法与补全同步更新。
- **验证**：smoke 拆出 `scripts/smoke-mcp.ts` / `scripts/smoke-import.ts`（由
  `scripts/smoke.ts` 调用）用 fake 服务覆盖成功/失败/超时/中断/缺服务/取消/授权轮询/
  legacy `selectModel` 场景与 helpers；Node 24.22.3 下 `npm run check`、`npm test`
  （SMOKE PASS）、`bash scripts/standards-check.sh --quiet` 全部 exit 0。**未**运行真实
  DeepSeek 账号导出导入 E2E、真实 MCP OAuth 授权或真实 Codex/Claude 配置导入（均
  fake/结构化验证）；rc.3 profile 启动验证只覆盖服务装配与 headless 启动，不含真实网络导入。
- 文档：更新 README / UPGRADE / docs/COMMANDS.md（命令表 84 条）；i18n 新文案暂以中文
  回退（未扩 en 字典）。

### Added · `/worktree` enter/exit/--fetch、`/changes` 本地 git 操作、`@` 插件引用

补齐 worktree rc.1 增量面、本地改动操作与插件引用补全（AC-001 / AC-005 / AC-006）。

- **`/worktree` 增加 `enter <名称>` / `exit`，`new` 支持 `--fetch`**：
  `src/kernel/agent-extra-types.ts` 的 `WorktreeService` 扩展 `create({ name?, from?,
  fetch? })`、`enter(agent, { name }, signal?)`、`exit(agent, signal?)` 与
  `EnterWorktreeRequest` / `EnteredWorktree` 类型；`/worktree new <名称> [起点] [--fetch]`
  解析 `--fetch` 传 `create fetch:true`（`--fetch` 必须带起点
  `refs/remotes/<remote>/<branch>`，缺失或未知选项给出明确 notice 且不调宿主）；
  `enter <名称>` 调 `worktrees.enter`、`exit` 调 `worktrees.exit`；旧宿主缺 `enter`/`exit`
  方法时明确提示不支持，不崩溃；usage / 补全参数同步更新。
- **`/changes` 增加本地 git 操作**：`stage <路径...>` / `unstage <路径...>` /
  `commit <信息>` / `discard <路径...>`，在活动会话 cwd 上以 `git -C <cwd>` +
  `execFileSync`（argv 数组、30s 超时、输出有界）执行，helper 拆到
  `src/commands/commands/changes-actions.ts`；`discard` 必须先经 `openPicker` 确认，
  取消时**不执行**任何 git 还原；失败 / 非 git 仓库 / 无活跃会话都有明确 notice；
  无子命令时的原查看行为（宿主快照 / diff 账本 / 选中进 `/diff`）保持。
- **`@` 插件引用补全**：新增 `src/commands/plugin-refs.ts`，`atQuery` 在文件与
  `@session` 候选之后追加 `pluginInventory` `snapshot.entries` 去重候选
  （`moduleName` 作为 package，label 用 `entryId` 回退 `moduleName`，按当前 query 过滤，
  跳过非裸 npm 包名的 `moduleName`），插入 canonical mention
  `@[label](dsh-plugin:<package>)`（label 转义 `\` 与方括号，与宿主 mention 语法一致）；
  无 inventory / 空列表 / 抛错时返回空候选，不影响文件与 `@session` 补全。
- **验证**：smoke 用 fake `worktrees` / `pluginInventory` / `fileReferences` /
  `sessionReferenceResolver` 与**临时 git 仓库**覆盖 enter/exit/`--fetch`、旧宿主缺方法、
  stage/unstage/commit/discard（含取消确认不执行、确认还原、git 失败、非 git、无活跃会话）、
  插件候选去重 / query 过滤 / label 转义 / 宿主语法解析、atQuery 顺序与无/抛错 inventory
  降级；没有在真机 rc.1/rc.3 宿主上跑 worktree 或插件引用的能力级 E2E（结构化桩）。
  rc.5 真实 profile 上已跑 `/worktree new|list|exit`、`/changes stage|commit` 与 `@` 插件
  候选菜单的命令级 E2E（`--fetch`、`unstage|discard` 仍仅 smoke），见上方「发布要点」。
- 文档：更新 README、docs/COMMANDS.md、UPGRADE.md；i18n 新文案暂以中文回退（未扩 en 字典）。

### Added · 官方账号浏览器登录 + 默认模型官方逻辑 + `/models` 账号动态目录

复用官方 DeepSeek 账号插件与默认模型规则，修复 TUI 无 `webServer` 时 `/account login`
必然失败的问题。

- **挂载 loopback host-webserver**：`cordis.patch.yml` 新增行
  `nvim-tui-oauth-callback`（`@deepseek-ai/dsh-host-webserver`，`host: 127.0.0.1`、
  `port: 0`）；`package.json` 增加 peer `@deepseek-ai/dsh-host-webserver
  >=0.3.0-rc.1 <0.4.0` 与 devDependency `0.3.0-rc.3`，`package-lock.json` 用
  Node 24.22.3 更新（只更新 lock，未 `npm ci`）。
- **`/account login` 官方 OAuth 回调**：`callbackOrigin` 取
  `app.svc('webServer').getOrigin()`（不再自行 `freeLoopbackPort`），调用
  `startSignIn(client, origin, 'web')`；保持 authorizeUrl 显示与打开（`openExternal`
  可注入测试），新增 SSH loopback 端口转发提示；失败 / 取消 / 过期 / 超时均有明确
  notice；无 `webServer` 时明确提示不崩溃；不读不打印账号 token / `.credentials.yaml`。
- **默认模型官方等价逻辑**：新增 `initializeAccountDefaultModel(app)`
  （`src/commands/commands/account-default-model.ts`），登录成功后由
  `/account login` 调用：若有任一非 `deepseek-account` 可配置 provider 的
  `apiKeyEnv` 对应 `credentials.describe(ref).configured === true`（经
  `settings.describe({ redactSecrets: true })` + `provider.settingsPath`）则保留
  当前默认；否则保存 `llm.listModels('deepseek-account')` 第一个模型，已保存的
  account 模型仍在列表中则保留模型与 `reasoningEffort`；空目录 / 抛错 / 服务缺失
  不覆盖且不崩溃。
- **`/models` 与 `/model` 动态目录**：`deepseek-account` 用 `llm.listModels` 动态
  目录展示与校验；静态 provider 的 `configuredModels` 行为不变。
- 文档：新增 [docs/ACCOUNT-LOGIN.md](./docs/ACCOUNT-LOGIN.md)，更新 README /
  UPGRADE / docs/COMMANDS.md。smoke 以 fake `webServer` / `deepseekAccount` /
  `settings` / `credentials` / `llm` / `agentDefaultModel` 覆盖 callbackOrigin、
  无 webServer 降级、默认模型切换 / 保留 / 阻止 / 失败降级、动态目录展示与校验、
  静态 provider 回归；**没有**自动化运行真实浏览器 OAuth 登录（真实登录需手工验证）。

### Added · `/sessions current` 仅当前项目会话

`/sessions` 新增第四个筛选模式 `current`：只展示当前项目（`activeSessionCwd(app)`：活跃会话
的 `workingDirectory` 服务值，回退 `session.header.cwd`，无活跃会话回退 `process.cwd()`）的
会话，并照常隐藏已归档会话。

- **参数与补全**：`/sessions current`（大小写不敏感，中文别名 `当前项目`）；命令 usage 与
  补全同时列出 `all|only|current`；未知词仍回退默认 `hide`；`/sessions`（默认）、`all`、`only`
  的既有归档筛选语义**完全不变**。
- **cwd 规范化比较**：新增纯函数 `sameProjectCwd(cwd, currentCwd)`（`src/sessions/project-filter.ts`），
  用 `realpathSync`（路径不存在时回退 `path.resolve`）规范化后再比较，符号链接（如 macOS
  `/tmp` → `/private/tmp`）与相对路径都能匹配到同一项目；`undefined`/空 cwd 一律不匹配，
  不把无目录会话漏进当前项目视图。
- **所有来源一致过滤**：工作区行（仅匹配 `w.path` 的工作区；`inWs` 仍收集全部工作区的
  sessionIds 防重复）、未分组 live（`header.cwd`）、`historyHeaders`（`h.cwd`）、
  `historyById` 其他目录行（`h.cwd`）以及「未分组」子选择器都按同一 cwd 匹配；其他项目会话
  不会泄漏、同一会话不重复显示。
- **筛选行常驻**：`🔎 筛选：…（Enter 切换）` 不再只在存在已归档会话时出现（否则没有归档的
  仓库无法切到 `current`）；`current` 标签为「筛选：仅当前项目」；Enter 循环
  `hide → all → only → current → hide` 并重开浏览器。
- smoke 覆盖 `parseArchiveMode('current')`、四态 cycle、`archiveVisible` 的 current 两态、
  `sameProjectCwd`（符号链接 / 相对路径 / 不同路径 / undefined / 不存在路径回退）、命令
  args 含 `current`，并用 fake app 直接断言 current 对所有来源的过滤与不泄漏 / 不重复。

## [v0.7.1] — 2026-12-18

### 发布要点

本版把依赖锚点前移到 **dsh 0.3.0-rc.3**：`devDependencies` 的 14 个 `@deepseek-ai/dsh-*` 钉
`0.3.0-rc.3`、`@deepseek-ai/cordis` 对齐 rc.3 的实际依赖 `~4.2.1`（共 15 个 `@deepseek-ai/*`）；
`peerDependencies`
（`dsh-agent` / `dsh-llm` / `dsh-tools`）与 `engines.dsh` **保持 `>=0.3.0-rc.1 <0.4.0`**
（同时兼容 rc.1 与 rc.3 宿主），`engines.node` 不变 `^24.22.3 || >=26.13.1`（与 rc.3 dsh 的
`engines` 逐字一致）；`package-lock.json` 按 Node 24.22.3 重生成：只有 26 个 `@deepseek-ai/*`
条目变化（`tar` / `@types/node` 等其它依赖零漂移），重跑幂等，`npm ci` 校验 exit 0。
rc.1 → rc.3 对 TUI 消费面**没有 breaking**：devDependencies 的 14 个 `@deepseek-ai/dsh-*` +
`cordis`（15 个 `@deepseek-ai/*`）中 13 个 `lib/`（含 `lib/types/`）与 rc.1 逐字节一致
（12 个 `dsh-*` + `cordis` 4.2.0 → 4.2.1），`@deepseek-ai/dsh-tools` 与
`@deepseek-ai/dsh-session-projection` 只有**注释**改动（文档链接路径）——API 适配**零改动**。
本版的新功能改动是接入 rc.3 的 **user-questions 超时面（两条路径）**：
- **blocking `timeout.id`**：带 `timeout.id` 的提问显示 `超时倒计时: m:ss` 与 `[h] 保持`，
  按 `h` 调 `holdTimeout(agent, id)`，宿主确认（返回 `true`）才显示「已保持（不会超时）」；
  回答 / 取消 / 请求 abort 停止 watcher，**超时到期 / 请求 abort 时静默关闭提问浮窗**（不再停在
  `0:00` 直到用户按 Esc，也不会误发 `dsh-questions-cancelled` 去结算下一个队首）；宿主没有
  `userQuestions` 服务 / `watchTimeout`、请求不带 `agent`（无法 watch）、或 `holdTimeout` 缺失
  时降级为旧界面（不崩，也不显示无法兑现的 `[h]` 提示 / 键位）。
- **timed `wait: { callId, timed: true }`**（`ask_user_question` 带 `timeout>0` 的前台等待）：
  请求带 `wait.callId` + `wait.timed === true` 且带 `agent` 时调
  `userQuestions.attachWait(agent, callId, signal)` 并**保持流打开**（打开即 claim，暂停宿主
  deadline）；首帧 `{ remainingMs }` 设置 `mode: 'timed'` 的 timeout 状态、浮窗显示
  `超时倒计时: m:ss` 并本地每秒递减；按 `h` **保持 claim**（不调 `holdTimeout`、不 abort
  attach 流）、本地倒计时停止并显示「已保持（不会超时）」，回答仍正常返回 answers；倒计时到 0
  且未保持时 Lua 发 `dsh-questions-timeout-expired` → runner abort attach 流释放 claim，宿主按
  自身 deadline 结算为 pending、请求 `signal` abort → 静默关闭浮窗（行显示 `等待超时…`，
  **不留 `0:00`**）；回答 / 取消 / 请求 abort 也会 abort attach 流并清理；`attachWait` 缺失 /
  抛错 / 无首帧 / 无 `agent` 时降级为旧界面（不崩）；blocking 倒计时到 0 **不**发该通知。
- 无 `timeout` / `wait` 的旧请求界面与行为完全不变。
隔离前缀下的最小 profile
（`@deepseek-ai/dsh-base@0.3.0-rc.3` + `dsh-nvim-tui` 打包产物，peer 全绑 rc.3 / cordis 4.2.1）
headless 启动 exit 0（`dsh --version` = `0.3.0-rc.3`），rc.3 path-mapped 类型检查 exit 0。
本版作为 **v0.7.1** 发布，版本号已统一：`package.json`、`package-lock.json`、
`src/kernel/app.ts` 的 `BUILD_VERSION` 均为 `0.7.1`（`npm version 0.7.1 --no-git-tag-version`；
适配与修复内容本身在 `0.7.0` 工作树上完成，隔离 profile 验证产物也由该工作树构建，见
[docs/RC3-ADAPTATION.md](./docs/RC3-ADAPTATION.md)）。

**本版不声称**：没有做 rc.3 真机模型对话（隔离 `DSH_HOME` 无 API key）；没有在 rc.3 宿主上
逐项重跑子代理 / AgentTeam / worktree / MCP 的能力真机 smoke（这些包 `lib/` 逐字节一致只能
证明 API 没变，不能当成「在 rc.3 上跑过」）；完整 profile 未在 rc.3 上验证；**没有**在 rc.3 上
亲测 CUA 工具；user-questions 超时 UI（blocking 与 timed 两条路径）只在 fake 宿主服务 +
headless nvim 的 smoke 上验证过，**没有**在真实 rc.3 宿主上驱动 `ask({ timeoutMs })` 的端到端
超时 / hold，也**没有**在真实 rc.3 宿主上驱动 timed `ask_user_question`（`wait` + `attachWait`
claim）的端到端倒计时 / 到期释放。用户侧真机验证（**非团队自动 E2E**）：timed 超时的倒计时 /
到期行为已由用户在真机上手工验证；团队侧的自动化验证仍只有 fake 宿主服务 + headless nvim 的
smoke，**没有**在 rc.3 宿主上跑过自动化 E2E。

### rc.1 → rc.3 变化（TUI 消费面）

- **CUA（电脑操作）默认启用，但不是 TUI 功能**：rc.3 退役可选实验 bundle
  `@deepseek-ai/dsh-cua-bundle`，把 CUA 折进 Web 组合 `@deepseek-ai/dsh-web-app` 的
  `cua.patch.yml`（内置 `ui-cua` 设置行，`enabled` 默认 **true**，外加 `cua-runtime` group）；
  旧 profile 由 `dsh-app-boot` 的 `migrateCuaBundle()` 迁移补写 `ui-cua.config.enabled: true`。
  CUA 的**实时预览**（自动化窗口画面）、**窗口边框 / 虚拟指针动画**（`dsh-cua-animations`
  原生 overlay + Web 偏好开关）、**应用授权倒计时**（`approvalTimeoutMs`，默认 30000，只在挂
  `ui-cua` 的 Web / Desktop 组合里生效）、Plugins → Computer use 设置页、首次使用引导与
  Session panel 的 Computer use 活动行都是 **Web / Desktop / 原生面，TUI 不支持也不伪装**；
  最小 TUI profile（`dsh-base` + `dsh-nvim-tui`）不挂 `ui-cua`，因此没有 CUA 运行时与开关。
  CUA 的**工具本体通用支持**：`cua` / `cua_run_code` 就是普通工具调用，TUI 走通用工具卡 /
  PTC 子调用渲染，没有特判、也没有 CUA 专属 UI；没有在 rc.3 上亲测 CUA 工具。
- **`@deepseek-ai/dsh-user-questions` 新增超时面（增量 API）**：`user-questions/request`
  的请求类型变成联合——旧分支 `wait?: { callId, timed? }` 形状与语义**完全不变**，新分支
  `timeout: { id }` 由宿主在 `ask()` 收到正的 `timeoutMs` 时下发；新增
  `watchTimeout(agent, id, signal)`（只观察、不暂停计时：首帧 `{ remainingMs }`，hold 时
  `{ held: true }`，请求结算或观察方 abort 时收流，已结束的请求不发任何帧）、
  `holdTimeout(agent, id)`（永久取消超时、问题仍可回答，返回 `false` 表示 deadline 不归该
  agent 或问题已结束）、`attachWait(agent, callId, signal)`（timed 前台等待的 claim 流：打开即
  claim、暂停宿主 deadline，首帧 `{ remainingMs }`，流关闭 / abort 时释放 claim 并恢复宿主
  deadline，宿主到期把 `ask_user_question` 结算为 `{ pending: true, callId }`）、类型
  `QuestionTimeoutId` / `QuestionTimeoutEvent` 与错误码
  `ASK_TIMED_OUT` / `BAD_TIMEOUT`。**TUI 侧接入（本版新增）**：请求带 `timeout.id` **且带
  `agent`** 时调 `userQuestions.watchTimeout(agent, id, signal)`，浮窗第一行显示
  `超时倒计时: m:ss`（按首帧 `remainingMs` 本地递减）、页脚追加 `[h] 保持`；按 `h` 发
  `dsh-questions-hold` → `holdTimeout(agent, id)`，返回 `true` 才切到「已保持（不会超时）」
  并去掉 `[h]`（返回 `false` 不误报）；回答 / 取消 / 请求 `signal` abort / 队列丢弃时 abort
  watcher；**超时到期 / 请求 abort 取消的是队首时，runner 先调 `questions_close_silent()`
  静默关闭浮窗再推进队列**（不发 answered / cancelled 通知，避免结算下一个队首；正常回答 /
  取消仍由浮窗自己关闭，不重复静默关闭）；`userQuestions` 服务或 `watchTimeout` 缺失、方法
  抛错、请求不带 `agent`（无法 watch）时**不设置 timeout 状态**——降级为旧界面（不崩，也不
  显示无效的 `[h]` 提示与键位）；`holdTimeout` 缺失时只显示倒计时、不给 `[h]`；不带 `timeout`
  的旧请求不启动 watcher、`show_questions` 单参数调用、行 / 页脚 / 键位完全不变。
- **timed `ask_user_question` 的 `wait: { callId, timed: true }`（`attachWait` claim）**：宿主
  对带 `timeout>0` 的前台等待下发 `wait.callId` + `wait.timed === true`（不带 `timeout.id`，
  所以旧的 `watchTimeout` 路径不适用）。**TUI 侧接入（本版新增）**：请求带有效 `wait.callId` +
  `wait.timed === true` **且带 `agent`** 时调 `userQuestions.attachWait(agent, callId, signal)`
  并保持流打开（打开即 claim，暂停宿主 deadline）；**首帧** `{ remainingMs }` 才设置 timeout
  状态（`mode: 'timed'`、`canHold: true`），浮窗显示 `超时倒计时: m:ss` 并本地每秒递减；按 `h`
  不再调 `holdTimeout`，而是**保持 attach 流打开**（claim 不释放）、标记 `held` 并停止本地
  倒计时 → 浮窗显示「已保持（不会超时）」，回答仍正常 resolve 返回 answers；倒计时到 0 且未
  保持时 Lua 发 `dsh-questions-timeout-expired` → runner 若队首是未保持的 timed entry 则 abort
  attach 流（**释放 claim**），宿主 deadline 恢复并按自身 deadline 到期 → 请求 `signal` abort
  → 复用 `abortQuestions` / `questions_close_silent()` 静默关闭浮窗（浮窗行显示 `等待超时…`，
  **不留 `0:00`**）；回答 / 取消 / 请求 `signal` abort 同样 abort attach 流并清理；`attachWait`
  缺失 / 抛错 / 无首帧 / 无 `agent` 时不设置 timeout 状态——降级为旧界面（不崩，无无效 `[h]`）；
  **blocking `timeout.id` 路径完全不变**（倒计时到 0 不发 `dsh-questions-timeout-expired`、
  `h` 仍调 `holdTimeout`）；无 `wait` 的旧请求不碰 `attachWait`。smoke 覆盖（fake 宿主 +
  headless nvim：attachWait 参数 / 首帧 0:20 倒计时 / 本地递减 / `h` 保持 claim / 到期释放
  claim + 静默关闭 / 回答取消 abort 清理 / 缺失与无首帧降级 / blocking 回归），**没有**在真实
  rc.3 宿主上驱动 timed 端到端倒计时 / 到期释放。
- **其它**：`dsh-tool-registry-native` 的 `apply(ctx, config?)` 新增可选
  `Config { allow?: string[] }`（按名字限定 root 能声明 / 执行的工具）；`dsh-agent-loop` 的
  `agents` 配置从 `never`（配置即校验失败）改成「启动时忽略 + 每 load 警告一次」；
  `dsh-official-bundles` 新增 `cua-mcp` profile 模板（`@deepseek-ai/dsh-cua-mcp`）并把
  `dsh-experimental-auto-review` 从 More 列表挪到 Extension 列表。TUI 都不直接消费。
- **包清单**：`@deepseek-ai/dsh-cua-bundle` 退役（rc.1 包集 390 → rc.3 包集 389 个
  `@deepseek-ai/*`，378 个 `dsh-*` 全 `0.3.0-rc.3`）；`cordis-plugin-*` 1.2.1 / timer 1.3.1、
  `cosmokit` 1.10.1、`schemastery` 3.20.1 随 cordis 4.2.1 一起前移。

逐项差异、支持矩阵与未覆盖项见 [docs/RC3-ADAPTATION.md](./docs/RC3-ADAPTATION.md)。

## [v0.7.0] — 2026-12-14

### 发布要点

本版将宿主锚点前移到 **dsh 0.3.0-rc.1**：`peerDependencies`（`dsh-agent` / `dsh-llm` /
`dsh-tools`）与 `engines.dsh` 均为 `>=0.3.0-rc.1 <0.4.0`，`devDependencies` 的 14 个
`@deepseek-ai/dsh-*` 钉 `0.3.0-rc.1`（共 15 个 `@deepseek-ai/*`，含 `cordis`），`@deepseek-ai/cordis` 对齐 rc.1 的实际依赖
`~4.2.0`，`engines.node` 改为 `^24.22.3 || >=26.13.1`（与 rc.1 dsh 的 `engines` 逐字一致）；
`package-lock.json` 已按 Node 24.22.3 重新生成（无 `0.2.2-rc.4` 残留，重跑幂等）。
TUI 启动时新增 **Node 版本 guard**：dsh 启动器自己不会拒绝旧 Node，TUI 在 `apply()` 里
检查 `process.versions.node`，低于 `^24.22.3 || >=26.13.1` 时向 stderr 输出当前版本与
`nvm use 24.22.3` 提示并 exit 1（`--help` / `--version` 不受影响）。
rc.4 → rc.1 的 TUI 消费面 breaking 已适配并保留旧宿主回退：`tools.schemas(agent)` →
`tools.getAll(scope)`（`/mcp` 工具清单）、`sessionProjections` /
`sessionProjectionCache.cachedSnapshot` → `sessionProjections.getProjectionsFromCache(...)`
（`/sessions` 持久化标题）；`/mcp probe` 对齐到 rc.1 的 Remote 入口
`probeFromClient(name, signal)`（回退旧 `probe(name, { signal })`）。Node 24.22.3 的
node:zlib 行为变化（截断 zstd 帧从返回空 buffer 改为抛 `Z_BUF_ERROR`）也已处理：只把
`Z_BUF_ERROR` 归为 torn → `empty`，其它解压错误仍是 `unreadable`。隔离前缀下的最小
profile（`@deepseek-ai/dsh-base@0.3.0-rc.1` + `dsh-nvim-tui` 打包产物，peer 全绑 rc.1）
headless 启动冷/热各一次均 exit 0（`dsh --version` = `0.3.0-rc.1`）。本版作为 **v0.7.0** 发布，
版本号已统一：`package.json`、`package-lock.json`、`src/kernel/app.ts` 的 `BUILD_VERSION`
均为 `0.7.0`（`npm version 0.7.0 --no-git-tag-version`；适配内容本身在 `0.6.11` 工作树上完成，
验证产物也由该工作树构建，见 [docs/RC1-ADAPTATION.md](./docs/RC1-ADAPTATION.md)）。

**本版不声称**：没有做 rc.1 真机模型对话（隔离 `DSH_HOME` 无 API key）；没有在 rc.1
宿主上逐项重跑子代理 / AgentTeam / worktree / MCP 的能力真机 smoke（新增 smoke 是结构化
桩，历史真机基线仍是更早的 rc 版本）；完整 profile 未在 rc.1 上验证；Web / Desktop 专属
功能（代码审阅页、Web 远程、会话状态面板与已读未读、DeepSeek 导入、语音/朗读、Web 插件
市场 Discover 页、Timeline、`/side` 右侧栏、IM/连接器、Office 预览、桌面更新）不支持；
`@` 插件引用未实现。

### Breaking 适配（rc.4 → rc.1）

- **工具注册表**：`@deepseek-ai/dsh-tools` 删除 `ToolsService.schemas` / `definitions` /
  `executable` / `resolve`，新增 `get` / `getAll` / `include` / `setRoot` / `setHosts`。
  `src/commands/commands/mcp.ts` 新增结构类型 `ToolRegistryRead` 与 `toolNamesOf()`：
  优先 `getAll(scope)`（rc.1），回退 `schemas(agent)`（旧宿主），都没有时返回空列表。
  `/mcp`、`/mcp tools`、`/mcp resources` 的 MCP 工具枚举都走这一入口；`tui_command` 的
  单参数 `tools.register(defineTool(...))` 在 rc.1 签名下仍兼容。
- **投影缓存 / 会话标题**：`cachedSnapshot` 从 `SessionProjectionCache` 与
  `SessionProjectionRegistry` 删除（连同 `checkpoint` / `restore` / `restoreFloor` /
  `viewCheckpoint` / `hydrate`、`evaluateState` 等），解码后的零 I/O 读取改为
  `sessionProjections.getProjectionsFromCache(header, ['title'], { acceptLowerFormatVersion: true })`。
  新增 `src/sessions/projection-title.ts`（`cachedSessionTitle()`）：先读 rc.1 面，再回退
  旧 `cachedSnapshot(header, ['title'])`，都读不到时由调用方保留 `header.title` 兜底；
  每步 fail-soft。`src/sessions/index.ts` 的 `refreshHistory` 同时传入
  `sessionProjections` 与 `sessionProjectionCache`。
- **MCP probe 入口对齐**：`src/kernel/agent-extra-types.ts` 的 `McpManagerService` 把
  `probeFromClient` 与旧 `probe` 都声明为可选；`src/commands/commands/mcp.ts` 的
  `probeServer()` 优先 `probeFromClient(name, signal)`（rc.1 的 Remote 实现入口，调用方
  持有取消信号），回退旧 `probe(name, { signal })`，两者都无时报「宿主不支持 MCP probe」
  走既有 catch，不崩溃。注意：`probe` 方法在 rc.4 与 rc.1 服务上都存在，这**不是**删除性
  breaking，而是把 TUI 调用对齐到宿主 Remote seam。
- **会话 / 代理 / 子代理 / 工作树 / LLM（调用形状不变，已核对 rc.1 声明）**：
  `dsh-session` 的 `Session` / `SessionStore` 由 class 改为 interface、`ctx.sessions` 改由
  `dsh-session-store` 提供、`sessions.fork()` 删除（TUI `/fork` 走 `agents.create` + `seed`
  + `inheritedEventCount` + `meta.isSeeded`，不调用被删方法；session 格式版本仍是 4）；
  `dsh-agent` 的 `Agent` / `AgentHandle` / `AgentOptions` 形状未变（新增
  `CreateAgentOptions.parentSource`、`createFromData`、`foldConsumedWorkForEvent`，
  `meta.origin` 放宽为 `SessionOrigin`）；`dsh-subagent` 的 `prompt` 请求/回执未变（新增
  `capacityOf` / `selectModel` / `selectModelByUser`，TUI 未接入）；`list_agents` 的模型
  工具结果改为 `{ running, limit, agents }`（TUI 不消费该工具；`/subagents` 走
  `subagents.listChildren` + 父日志 `subagent/catalog` 兜底）；`dsh-experimental-worktree`
  的 `create` / `restore` 未变（新增 `fetch`、`enter` / `exit`、`EnteredWorktree`、
  `WorktreeError` 等增量，TUI `/worktree` 未接入新入口）；`dsh-llm` 的 `LlmService` 方法
  保留并新增，`LlmResolvedModelInfo` 逐字相同，TUI 的三个运行时 import
  （`createUserMessage` / `createToolResultMessage` / `BlockAssembler`）在 rc.1 上仍可用。
  逐项 diff 见 [docs/RC1-ADAPTATION.md](./docs/RC1-ADAPTATION.md)。

### Node.js / zstd

- **Node 版本启动 guard（新增）**：`src/kernel/node-version.ts` 提供纯 helper
  `nodeVersionSupported(v)`（按 dsh 0.3.0-rc.1 的 `engines.node`：`^24.22.3 || >=26.13.1`
  —— 24.x 从 24.22.3 起支持、25.x 不支持、26.x 从 26.13.1 起支持、27+ 支持，无法解析的
  版本 fail closed）与 `nodeVersionRejection(v)`（当前版本 + `nvm use 24.22.3` 提示）。
  `src/index.ts` 的 `apply()` 在 `--help` / `--version` / 未知参数处理之后、
  `createApp` / boot 之前检查 `process.versions.node`：不支持时向 stderr 写入清晰提示并
  `exit(1)` 后 `return`。背景：dsh 启动器自己不拒绝旧 Node（Node 24.18 下 `dsh --version`
  仍 exit 0），此前 TUI 会在旧 Node 上静默进入 rc.1 宿主。
- `src/kernel/session-health.ts`：Node 24.22.3 起，带有效魔数的截断 zstd 帧解压会抛
  `Z_BUF_ERROR: unexpected end of file`（Node 24.18 返回空 buffer）。`checkSessionLog`
  现在只把 `code === 'Z_BUF_ERROR'` 归为 torn → `empty`；非 zstd 内容、校验/长度损坏等
  其它错误仍为 `unreadable`。
- `scripts/smoke.ts`：新增 Node 版本 guard 边界断言（24.18.0 / 24.22.2 / 25.0.0 / 26.13.0
  拒绝，24.22.3 / 26.13.1 / 27.0.0 接受，含 `v` 前缀与不可解析输入的 fail closed），以及
  rc.1 宿主形状用例（`tools` 只有 `getAll`、`mcpManager` 只有 `probeFromClient`）、
  标题投影三代用例（rc.1 `getProjectionsFromCache` / rc.4 `cachedSnapshot` / header 兜底，
  含 rc.1 的 cache 只有 `checkpointRowsForHeader` 也不影响）、以及非 zstd 内容 →
  `unreadable` 的对照断言（证明不是把所有解压错误都吞成 torn）。

### TUI 支持 / 不支持（rc.1 口径）

- **TUI 可承载（既有入口在 rc.1 上继续可用）**：`/mcp` 的 MCP 管理（状态 / 重启 / 探测）
  与工具发现、`/worktree` 的工作树创建/列出/恢复/diff、`/subagents` 与 `/team` 的子代理
  目录/续聊与共享任务板；以上不新增 Web 页面。
- **不支持（Web / Desktop 专属，不伪装）**：代码审阅页、Web 远程（二维码登录 / 私密
  登录链接 / owner 批准的浏览器配对）、会话状态面板与已读未读提醒、DeepSeek 官网会话
  导入、语音输入、朗读、Web 插件市场 Discover 页（`plugin_market` 工具）、Timeline、
  `/side` 右侧栏、IM 连接器（飞书 / 企业微信 / 钉钉等）与 MCP 连接器 UI、Office 预览
  （Desktop 原生只读 / Web 侧栏文档预览）、Desktop 更新渠道。TUI 的 `/market` 是本地
  插件管理，不等于 Web Discover 页。
- **未实现**：`@` 插件引用（TUI 输入框的 `@` 只补全文件与 `@session`）。

### 验证

| 命令 | exit | 证据（本地诊断产物，位于 `node_modules/.probe-030rc1/`，不入库） |
|------|------|------|
| `npm run build`（Node 24.22.3） | 0 | `evidence/build-rc1.log` |
| `npm run check`（Node 24.22.3） | 0 | `evidence/check-rc1.log`、`evidence/nodeguard/check-rc1-nodeguard.log`（双 tsconfig + arch-check + 79 ops） |
| `npm test`（Node 24.22.3） | 0 | `evidence/smoke-rc1.log`、`evidence/nodeguard/smoke-node24.22.3.log`（`SMOKE PASS`，含 rc.1 形状 / 标题投影 / zstd / node guard 断言） |
| `bash scripts/standards-check.sh --quiet` | 0 | `evidence/standards-rc1.log`、`evidence/nodeguard/standards-rc1-nodeguard.log`（WARN：仅既有的 4000 文件扫描上限，无新增/恶化） |
| Node guard 运行时：rc.1 宿主 + Node 24.18 | 1 | `evidence/nodeguard/rc1-node24.18-err.log`（stderr 含 `v24.18.0` 与 `nvm use 24.22.3`，未进入宿主） |
| Node guard 运行时：rc.1 宿主 + Node 24.22.3 | 0 | `evidence/nodeguard/rc1-dump-node24.22.3.txt`（新 tarball 覆盖最小 profile 后 headless 启动 exit 0） |
| `tsc -p node_modules/.probe-030rc1/tsconfig.rc1.json --noEmit` | 0 | `evidence/rc1-src-tsc.log`（src 对 rc.1 声明 0 输出） |
| `tsc -p node_modules/.probe-030rc1/tsconfig.conformance-adapted.rc1.json` | 0 | `evidence/conformance-adapted-rc1.log` |
| rc.1 隔离宿主最小 profile headless 启动 | 0（冷/热各一次） | `evidence/runtime/cold-run/exit-code.txt`、`warm-run/` |

- 仓库根 `node_modules` 仍是旧版（`0.2.2-rc.1`，未执行 `npm ci`），lock 已锁 `0.3.0-rc.1`：
  `build/check/test` 是「既有旧声明 + 结构适配」下跑的，rc.1 类型由 probe tsconfig 单独
  证明，rc.1 运行时由隔离 profile（打包 tarball + `dsh-base@0.3.0-rc.1`）证明；真正
  `npm ci` 后应重跑 `build/check/test`。

## [v0.6.11] — 2026-12-11

### 发布要点

本版是 **approval 展示与失败语义修复发布**：审批浮窗的 `说明` 行来自模型生成的 reason，
而 `nvim_buf_set_lines` **拒绝任何含换行的条目**（`'replacement string' item contains
newlines`）——旧实现把整段 reason 拼成一行 `说明: …`，于是**一个多行 reason 就让整个浮窗
打不开**；浮窗打不开的 catch 又把这次审批 settle 成 `rejected`，于是"用户根本没看到请求"
被记成"用户拒绝"，同时污染决策日志与宿主审计。修复分两半：Lua 侧把 reason 按 CRLF/LF/CR
规范成**真正的 buffer 行**（首行保留 `说明: ` 前缀、续行缩进对齐、尾部空行丢弃、空白 reason
渲染为 `说明: 无`、病态长度与参数区同一个 24 行上限并以 `…` 明示），Node 侧把浮窗失败的结局
改为宿主自身的 fail-closed 词汇 `unavailable`（"没弹过窗/没有决定"），不再冒充人工拒绝；
`/approvals` 历史对 `unavailable` 用中性 `·` 而不是拒绝符 `✗`。**正常审批路径完全不变**：
y / a / n / Esc 的结果语义、队列推进与浮窗替换行为都与 v0.6.10 一致。宿主锚点不变
（dsh `0.2.2-rc.4`；Node ≥24.9）。版本号已统一：`package.json`、`package-lock.json`、
`src/kernel/app.ts` 的 `BUILD_VERSION` 均为 `0.6.11`。

**本版不声称**：没有 rc.2 真机运行——真机验证基线仍只到 v0.6.8 的 rc.4 结构适配，本版只在
仓库内 `npm run check` 与 `npm test`（build + smoke）层面验证；`standards` 检查本次是**自然
0/0**（无新增/恶化违规、也无需接受存量基线），但扫描**达到 4000 文件上限**、结论是 WARN
（覆盖面不完整）——**不**把它写成"全仓扫描完整"。

### Fixed · 多行 reason 导致审批浮窗打不开

- `nvim/lua/dsh_tui/popup_core.lua`：新增 `approval_reason_lines`——reason 是模型生成的
  文本，可能带 CRLF / LF / CR，而 `nvim_buf_set_lines` 对任何含 `\n` 的条目直接抛
  `item contains newlines`，旧实现那行 join 后的 `说明: <reason>` 会**整窗失败**（再被记成
  拒绝）。现在先把 `\r\n`、`\r` 统一成 `\n` 再分行：第一行保留 `说明: ` 前缀，续行以 6 空格
  缩进对齐（视觉上仍属于"说明"块），尾部空行丢弃（避免只留缩进的空行），纯空白 reason
  渲染为 `说明: 无`；行数超过 `APPROVAL_REASON_MAX_LINES`（24，与参数区上限一致）时截断并
  补一行 `      …`，让决策键位始终留在屏幕上。参数区 `approval_arg_lines` 不变。
- 为什么不能只改 Node 侧：reason 的多行性是**渲染层**的约束（buffer 行不能含换行），Node
  侧无论怎么转义都只能得到一行难读的长文本；真正的"多行 reason 可读"必须在 buffer 行上实现。

### Fixed · 审批浮窗失败不再记成人工拒绝（`unavailable`）

- `src/commands/commands/approvals.ts`：新增纯函数 `settleApprovalFloatFailure(settle,
  notice)`，固定 settle `'unavailable'` 并提示 `⚠ 审批浮窗打开失败，本次审批不可用（未由人
  决定）`。`unavailable` 是 dsh-user-approval 自己的 fail-closed 词汇（宿主把"没有答案"
  都归一到这里），语义是"没有 UI 展示过、没有人决定"，与 `rejected` 的"人说了 no"不同。
- `src/commands/index.ts`：`showApprovalFloat` 的 catch 改走该 helper，并保留 `A.approvalReq
  === req` 守卫与该请求的 `A.settleApproval`（队列感知的 settle，失败后下一个 head 仍会推进）。
  不再出现 `settleApproval('rejected')`——只测纯函数不够，smoke 直接对**接线**做源码断言，
  防止 catch 里又被写回 `rejected`。
- `src/commands/commands/approvals.ts` 的 `mark()` 对 `unavailable` 返回中性 `·`，`/approvals`
  里"没弹窗"不再是 `✗`；记录内容本身就是 `unavailable`，读日志的人不会误以为有人拒绝。
- `scripts/smoke.ts`：新增 3 行 reason（CRLF+LF）逐行断言（无 CR/LF 残留、首行带前缀、续行
  缩进）、空 reason → `说明: 无`、40 行病态 reason 触顶（`      …`、总行数受限）、`<Esc>` 仍
  映射到 `approval_decide("n")`（本版不动键位语义）、以及 `settleApprovalFloatFailure` 的
  outcome/文案与 `/approvals` 历史的 `·`/`unavailable` 断言。

## [v0.6.10] — 2026-11-25

### 发布要点

本版是 **feed 生命周期修复发布**：`close_chat` 或子代理 view/chat 关闭（含两者互换）之后，
旧 `FeedRenderer` 已经排队的 40ms 节流 flush 与 500ms "thinking…" 活动 ticker 仍会向**已被
wipe 的 buffer** 写入，抛出 `nvim_buf_set_lines: Invalid buffer id: N` 并刷 "render flush
failed"（线上会话报告的现象）。修复把"谁拥有 buffer 生命周期"从渲染器里移出去：新增
`src/feed/lifecycle.ts` 承载 retire / 重绑定 / flush 失败分类，所有关闭路径都在删除 buffer
**之前**调用 `feed.dispose()`；Lua 侧 q/Esc 在 wipe 前增加 `rpcrequest` 关闭握手（原有的
`*-closed` 通知保留）。外部 `:bwipeout` 这类不受控删除由 flush 失败分类兜底：能拿到当前 buffer 就
重绑定并全量重绘，拿不到就静默停用；**非 buffer 错误仍然照抛**，不做 blanket swallow。宿主锚点
不变（dsh `0.2.2-rc.4`；Node ≥24.9），TUI 其余行为零改动。版本号已统一：`package.json`、
`package-lock.json`、`src/kernel/app.ts` 的 `BUILD_VERSION` 均为 `0.6.10`。

**本版不声称**：没有 rc.2 真机运行——真机验证基线仍只到 v0.6.8 的 rc.4 结构适配，本版只在
仓库内 `npm run check` 与 `npm test`（build + smoke）层面验证；`standards` 检查本次是**自然
0/0**（无新增/恶化违规、也无需接受存量基线），但扫描**达到 4000 文件上限**、结论是 WARN
（覆盖面不完整）——**不**把它写成"全仓扫描完整"。

### Fixed · 关闭 chat/子代理后旧 FeedRenderer 写已删 buffer（`Invalid buffer id`）

- 根因：`FeedRenderer` 的两个异步写触发（40ms 节流 `timer`、500ms 活动 `ticker`）都是
  fire-and-forget——`close_chat` / `close_subagent_view` / `close_subagent_chat` 删除 buffer 时，
  **已经排队**的那次 flush 不会消失，于是 `nvim_buf_set_lines` 拿到已失效的 buffer id 并抛错
  （"render flush failed" 刷屏，界面留下半写坏的内容）。
- `src/feed/lifecycle.ts`（新增）：`disposeFeed` 在 buffer 被删**之前**停掉节流 timer / 活动
  ticker / whale ticker，并把 `schedule`/`flush`/`applyEvent` 变成 no-op（幂等，任何关闭路径都
  可以调）；`handleFlushFailure` 只把 `Invalid buffer id` 当生命周期事件——用构造时传入的
  `idsProvider`（session 的 `chatBuf`/`chatWin`、子代理 float 的 `buf`/`win`）取**当前** buffer，
  经 `nvim_buf_is_valid` 校验后重绑定、清掉 `lastView`/extmark 并全量重绘；没有可用 buffer 就
  静默 retire（不抛、不写日志、不写坏界面）。**其它 RPC 错误原样 rethrow**：这里是失败分类，
  不是把所有错误吞掉。
- `src/sessions/services.ts`：`disposeLiveSession` 在 `close_chat` wipe 之前 dispose 该 session
  的 feed（线上 "Invalid buffer id" 的那条路径）；`rollbackAttach` 回滚半挂载 session 时先停
  feed 再 reclaim buffer。
- `src/subagents/index.ts`：view/chat 互斥切换时先 `dispose()` 旧 feed 再 `close_subagent_*`；
  `dsh-subagent-view-closed` / `dsh-subagent-chat-closed` 通知 handler 同样先 dispose（外部关闭
  兜底）；顺手把两处重复的"读子代理事件日志"分支收敛成 `readSubagentEvents`（行为不变，
  `try/finally` 关闭 read handle）。
- `nvim/lua/dsh_tui/subagent_chat.lua` / `nvim/lua/dsh_tui/popups.lua`：q/Esc 在原有
  `*-closed` 的 `rpcnotify` **之外**，wipe 前先发一次 `vim.rpcrequest(..., 'dsh-subagent-chat-close'
  | 'dsh-subagent-view-close')` **同步握手**——runner 在 `handleDshExtRequest` 里先
  `feed.dispose()` 再应答，Lua 收到应答后才 `wipe_previous()`。`*-closed` 通知仍是 `rpcnotify`
  （用于丢弃路由状态），但它落在 wipe 之后，只靠它太晚：40ms 窗口内的 flush 仍可能抢跑。
- `scripts/smoke.ts`：新增 FeedRenderer 生命周期用例（dispose 清掉排队 timer 且入口变 no-op、
  外部 wipe 能重绑定并重绘、无 buffer 时静默停用、非 buffer 错误仍抛、`disposeLiveSession`
  先 dispose 再 `close_chat`、float 互换的先后顺序），并让 smoke 扮演 runner 真实应答关闭
  握手（无人应答的 `rpcrequest` 会冻结 nvim）。

## [v0.6.9] — 2026-11-25

### 发布要点

本版是 **llm-pi-ai 模型目录修复发布**：`/models` 不再把
`providers.<route>.modelOverrides` 的字典键当成模型目录，`/model <provider>/<model>`
也不再因此拒绝未被覆盖的已安装模型。`configuredModels` 现在按 pi-ai 的嵌套形状
`providers.<route>.models` 解析 route 的模型列表，route 键**严格匹配**（大小写敏感，
兄弟 route 的模型不会串进来）；只有 `modelOverrides` 而没有 `models` 的 route 返回
`[]`（`/models` 退回信息行）——overrides 只是对内置目录已有条目的逐个覆盖，并不声明
该 route 服务的模型集合，所以这**不是**完整的模型目录发现。既有顶层形状（裸数组、
`{ models: [...] }`）保持不变。宿主锚点不变（dsh `0.2.2-rc.4`；Node ≥24.9），TUI 其余
行为零改动。版本号已统一：`package.json`、`package-lock.json`、`src/kernel/app.ts`
的 `BUILD_VERSION` 均为 `0.6.9`。

**本版不声称**：新增 provider catalog 发现（TUI 只枚举配置段里**显式声明**的
`models`，未声明的 route 仍显示信息行，不猜测内置目录）；也没有 rc.2 真机运行——
真机验证基线仍只到 v0.6.8 的 rc.4 结构适配。

### Fixed · /models 只列出 `modelOverrides` 子集、/model 拒绝其它已安装模型

- `src/commands/commands/models.ts`：`configuredModels` 不再把 llm-pi-ai
  `providers.<route>.modelOverrides` 的字典键当成模型目录。`modelOverrides` 只是对
  内置目录里已有条目的逐个覆盖，并不声明该 route 实际服务的模型集合；把它的键当成
  目录会让 `/models` 只显示被覆盖的子集，并让 `/model <provider>/<model>` 拒绝其它
  已安装模型（回归）。现在 route 只按 `providers.<route>.models` 解析，无 `models`
  就是一个空目录（返回 `[]`，`/models` 退回信息行），其它 route 的模型不会串进来。
- `scripts/smoke.ts`：overrides-only 断言改为 `[]`；嵌套 `providers.<route>.models`
  （单模型 / 多 provider 隔离 / 大小写严格匹配）、空与畸形形状、以及现有顶层
  `models` 数组的用例保留。

## [v0.6.8] — 2026-11-18

### 发布要点

本版是 **dsh 0.2.2-rc.4 的结构适配发布**：TUI 源码零改动，只前移依赖锚点
（`peerDependencies` / `engines.dsh` / devDependencies 全部到 `0.2.2-rc.4`），并在 rc4
隔离宿主上确认 headless 启动（最小 profile 下 rc4 peer 全绑定、`EXIT=0`）。唯一与 TUI
消费面相关的宿主变化是 `dsh-llm` 新增错误码 `CONTENT_REFUSED`（DeepSeek 拒答时取代
`MALFORMED_RESPONSE`，非 breaking）。rc4 的 DeepSeek 官网会话导入、LiveShare、桌面安装器
与 CI 改动都在 **Web / Desktop / 发布链路**：TUI 不支持、不列为 TUI 功能。

**本版不声称**：在 rc4 上做过真实模型对话，或在 rc4 上重跑过能力级 smoke（子代理 /
AgentTeam / worktree / MCP / 工具错误码 / batch append）——这些能力的历史验证基线仍是
rc.1；本版证据只到「类型面逐字节零差异 + rc4 宿主能启动并渲染」。版本号已统一：
`package.json`、`package-lock.json`、`src/kernel/app.ts` 的 `BUILD_VERSION` 均为 `0.6.8`。

### Changed · 宿主锚点前移到 dsh 0.2.2-rc.4（结构适配，TUI 零代码改动）

- `package.json`：`peerDependencies` 的 `@deepseek-ai/dsh-agent` / `dsh-llm` / `dsh-tools`
  与 `engines.dsh` 从 `>=0.2.2-rc.1` 改为 `>=0.2.2-rc.4 <0.3.0`；14 个
  `@deepseek-ai/*` devDependencies 从 `0.2.2-rc.1` 钉到 `0.2.2-rc.4`。
- `package-lock.json`：根 `packages[""]` 与各 `node_modules/@deepseek-ai/*` 条目同步到
  `0.2.2-rc.4`；rc.4 的 `dsh-llm` 多带一个 peer `@deepseek-ai/dsh-error@0.2.2-rc.4`，
  npm 已自动补进 lock（未写进 `package.json`，**不要**手工删）。
- 隔离宿主 `node_modules/.probe-rc4`：安装 `@deepseek-ai/dsh@0.2.2-rc.4`，
  `dsh --version` 输出 `0.2.2-rc.4`。
- 版本号/`BUILD_VERSION` 随本版 bump 到 `0.6.8`（`package.json` / `package-lock.json` /
  `src/kernel/app.ts` 三处一致）；banner 与 `--version` 由 `BUILD_VERSION` 插值，无代码分支。

### 差异（rc.2 → rc.4，只列与 TUI 有关的）

- **TUI 消费面只有一个新增错误码**：本仓库静态导入的 4 个包是 `@deepseek-ai/cordis`、
  `dsh-agent`、`dsh-llm`、`dsh-tools`。逐文件对比 rc.2 与 rc.4 的 `lib/`：`cordis`
  （4.1.0 未变）、`dsh-agent`、`dsh-tools` 完全一致；`dsh-llm` 只在
  `lib/types/error.d.ts` / `lib/types/error.js` / `lib/index.js` 的 `LlmErrorCode`
  枚举里新增 `CONTENT_REFUSED`。**没有 breaking change**，TUI 源码无需改动。
- **`llm-deepseek` 的拒答行为**：rc.4 里 DeepSeek 以 `stop_reason: "refusal"` 结束流时，
  适配器先 yield `usage`（已计费 token 保留）再抛 `CONTENT_REFUSED`（rc.2 报
  `MALFORMED_RESPONSE`），错误消息带上提供方说明；默认重试策略把拒答当终结，不重试。
  TUI 不在本地映射 LLM 错误码，错误文本原样随会话事件显示，因此行为兼容。
  注意：仓库 compare 列表里另有 `safetyCheck` 开关 / 「始终请求安全审核」两个提交，
  但 `dsh-v0.2.2-rc.4` tag 的 `config.ts` / `serialize.ts` / `wire-types.ts` / `types.ts`
  与 rc.2 逐字节一致（改动被后续「拒答不请求安全审核」提交抵消），发布包里也检索不到
  `safetyCheck` 配置键——rc.4 只落了拒答处理，**不要**按该开关配置。
- **能力相关包零差异**：`dsh-session`、`dsh-subagent`、`dsh-tool-subagent`、
  `dsh-agent-team`、`dsh-mcp-client` / `dsh-mcp-manager` / `dsh-mcp-resources`、
  `dsh-experimental-worktree` / `dsh-experimental-tool-worktree`
  的 `lib/` 与 `lib/types/` 在 rc.2 与 rc.4 之间逐字节一致。工具批量调度**没有独立包**：
  类型在 `@deepseek-ai/dsh-tools` 的 `lib/types/batch.d.ts`（`executeToolBatch`）与
  `lib/types/executor.d.ts`（`ToolBatchInput` / `ToolBatchResult`），追加事件走
  `@deepseek-ai/dsh-session` 的 `Session.append` 类型（`lib/types/index.d.ts`）；
  rc.4 安装树里**不存在** `dsh-tool-batch` 包，不要按该包名找依赖或类型。
- **新增一个包**：`@deepseek-ai/dsh-deepseek-chat-import`（rc3 功能）。**官方入口只有
  浏览器 UI**：浏览器 UI 槽位（`sidebar.session.action`）+ Host 侧 owner-only 上传路由
  `/api/deepseek-chat-import/archive` 与远程方法 `deepseekChatImport/limits`（只供浏览器
  前端调用）；**没有** TUI 命令、**没有** CLI 子命令、**没有** TUI 可直接调用的导入
  API。`dsh-official-bundles` 与 `dsh-tool-cordis` 只是把它登记为可选实验 bundle /
  服务目录条目（供 GUI 与 cordis 工具使用）。
- **LiveShare**：rc.4 把宿主进程的 `ELECTRON_RUN_AS_NODE` 传给 tunnel worker
  （`workerNodeModeEnv`），修的是桌面端 worker 被 Electron 单实例锁杀掉的问题；
  纯 Node 宿主下该值为 `undefined` → 传空对象，对 TUI 是 no-op。
- **发布 / CI / Desktop**：rc4 的 CI 只改了「缓存并限定 bubblewrap 下载」的 workflow；
  Windows 安装器的 `restart-status` 修复只动 `apps/desktop`。均无 TUI 运行时 API 变化。

### 未支持 / 不声称

- rc3 的 DeepSeek 官网会话导入：TUI **不支持**（无上传 UI、无命令、无服务 API 可调）；
  不把它列为 TUI 功能。
- LiveShare 分享：浏览器 / 桌面能力；TUI 没有分享 UI，也不声称支持。
- rc.4 上**没有**做真实模型对话，也**没有**逐项重跑子代理 / AgentTeam / worktree /
  MCP / 工具错误码 / batch append 的能力 smoke；这些能力的历史验证基线仍是 rc.1。
- 用「rc.4 宿主 + 仍为 rc.2 peer 的完整 profile」启动成功，只证明宿主/launcher 能起 TUI，
  **不**证明 peer 全量绑到 rc.4。

### 验证

- `node_modules/.probe-rc4/node_modules/.bin/dsh --version` → `0.2.2-rc.4`（exit 0）。
- 最小 profile（`@deepseek-ai/dsh-base` + `dsh-nvim-tui`，rc4 全绑定）headless 启动：
  `EXIT=0`；dump 有 banner（`dsh-nvim-tui 0.6.7 · channel 3`，**该次验证早于版本 bump**，
  banner 由 `BUILD_VERSION` 插值，本版发布后为 `0.6.8`）、会话、statusline；
  错误日志 `boot-complete` → `quit code=0` → `nvim-exit code=0`。2026-11-18 重跑仍 exit 0。
- 完整 profile（rc.4 宿主 + 部分 rc.2 peer）headless 启动：`exit 0`（连续两次）；
  ESM trace 同时出现 probe rc.4 与全局 rc.2 路径 → 仅作为「宿主能启动」的证据。
- rc.4 类型检查：`node_modules/.bin/tsc -p node_modules/.probe-rc4/tsconfig.rc4.json --noEmit`
  （path 映射到 rc.4 的 `lib/types`，覆盖整个 `src/`）exit 0。
- 仓库 `npm run build` / `npm run check` / `npm test`（= `smoke`）exit 0；bump 到 `0.6.8`
  后复跑三者仍 exit 0（`SMOKE PASS`），`package.json` / `package-lock.json` /
  `src/kernel/app.ts` 的版本一致。
  注意：本机 `node_modules` 尚未重装，仍是 `0.2.2-rc.1` 的包（`package-lock.json` 已锁
  `0.2.2-rc.4`）；`npm ci` / `npm install` 之后需要重跑一次 `build` / `check` / `smoke`，
  并确认 `lib/` 产物 diff 为空。

## [v0.6.7] — 2026-11-13

### Fixed · /subagents 在子代理 label 为多行时不弹 picker（picker 行双层单行化）

- **真实根因（与「空 catalog」是两件事）**：picker 的每一行都是**真正的 nvim buffer 行**，
  由 `nvim_buf_set_lines` 写入；而 `nvim_buf_set_lines` 拒绝任何携带 CR/LF 的项，抛
  `nvim_buf_set_lines: 'replacement string' item contains newlines`。子代理的 `label`
  往往是它**整段多行任务 prompt**，于是 `show_picker` 在浮窗打开**之前**就抛错；
  `src/kernel/app.ts` 的 `openPicker` 用 `.catch()` 吞掉该失败并 `settlePicker(null)`
  （即静默 `resolve(null)`），最终表现为**「`/subagents` 什么都不弹」而不是报错**。
  v0.6.6 的父会话 catalog 兜底只解决「列表为空」：只要列表里有任何一条多行 label，
  v0.6.6 依旧在 `nvim_buf_set_lines` 处抛错、依旧不开浮窗。
- **修法 1（数据层）**：`src/subagents/commands/subagents.ts` 新增并导出
  `singleLineLabel()`（把 `[\r\n\t]+` 连续串折成一个空格，空 label 仍为空），
  `childRows` 在拼好的 label 上应用它——picker 拿到的行本身已是单行；`childRows`
  同时导出以便 smoke 直接断言。
- **修法 2（兜底层）**：`nvim/lua/dsh_tui/popup_core.lua` 新增 `single_line_label()`，
  `show_picker` 与 `update_picker` 组装 buffer 行时都过一遍——任何调用方（含未来新增的
  picker）都不再可能把多行文本塞进 buffer；空 label 仍是空行。
- 已是单行的 label 输出与 v0.6.6 **逐字节一致**（仅在出现 CR/LF/TAB 时折叠），无行为变化。

### 说明

- 版本统一为 `0.6.7`：`package.json`、`package-lock.json`（root 与 `packages[""]`）、
  `src/kernel/app.ts` 的 `BUILD_VERSION` 与 CHANGELOG / UPGRADE 同步。本版只做版本与
  文档（修复提交 `27e742f` 已在 `main` 上），不改其他功能。
- 依赖审计口径保持 **runtime-only**（`npm audit --omit=dev --json`，清单只读
  `package.json` / `package-lock.json`）。**devDependencies 不在门禁范围内**：本版未把它
  写成通过，也不声称已消除（本次环境内 `npm audit` 无 registry 访问、未能重新取数，
  因此不给出新的漏洞计数，也不据此宣称"0 漏洞"）。
- rc.2 适配仍是结构适配（宿主 npm registry 无 `0.2.2-rc.2`）：本版**不声称** rc.2
  真机运行，真机验证仍只覆盖 rc.1。

### 验证

- `npm run build`（`tsc`）exit 0。
- `npm run check`（`tsc --noEmit` ×2 + `check-arch` + `app-ops-check`）exit 0；
  arch-check 与 app-ops-check（79 domain ops）均通过。
- `npm test`（= `npm run smoke`，含 `npm run build`）exit 0，输出包含 `SMOKE PASS`
  （其后 `graceful exit: ok`）。
- headless nvim（smoke 内真实 nvim + `nvim_buf_get_lines` 断言）覆盖本版修复：
  `show_picker` 传入 `任务第一行\r\n\t任务第二行` 后 buffer 行是
  `['任务第一行 任务第二行', '']`（多行折成一行、空 label 仍是空行）且浮窗已打开
  （即 `nvim_buf_set_lines` 未抛错）；`update_picker` 同样折叠；
  `childRows` 的多行子代理行断言为 `scout · 扫描仓库 再写测试 · L1 · 运行中`（不含 CR/LF/TAB），
  单行子代理行仍为 `普通子代理 · 已结束 · 刚刚`。
- 版本一致性：`package.json` / `package-lock.json`（root 与 `packages[""]`）/
  `BUILD_VERSION` 均为 `0.6.7`。

## [v0.6.6] — 2026-11-13

### Fixed · /subagents 在空 catalog 下不弹 picker（父会话 catalog 事件兜底 + fork 继承前缀）

- **v0.6.5 不含本修复**：v0.6.5 标签（`ee71721`）创建于修复提交 `d9945cd` **之前**。
  rc.1 宿主 `subagents.listChildren` 返回空（或抛错）、持久化 header 里也没有子会话时，
  v0.6.5 的 `/subagents` 仍是空列表、不弹 picker；本版把该修复随发布物带上。
- 根因 1：rc.1 的 `subagents.listChildren` 可能返回**空**（或抛错），持久化 header 里
  也没有子会话；父会话自己的日志其实把每个直系子会话记成 `subagent/catalog` 事件，
  `/subagents` 却只认 host catalog 与 header，于是空列表、不弹 picker。
- 修法 1：`listSubagentChildren` 在 host catalog 空/失败后扫描父会话日志（新增
  `src/sessions/subagent-catalog-log.ts`）：保留 `label`/`name`/`mode`/`childCreatedAt`，
  按 id 去重（后一条 catalog 版本覆盖前一条），`subagent/catalog-diagnostic` 与只带
  `reason` 的载荷不算子代理，cleaned id 照旧隐藏（运行中的除外）。host catalog 一旦
  给出行仍是权威，日志只补不覆盖。
- 根因 2（QA R-1）：`/fork`、`/branch` 把父会话日志**原样复制**进子会话，并把复制长度
  记为 `inheritedEventCount`；兜底扫描读的是整条日志，于是 fork 的 `/subagents` 会把
  **源会话**的子代理列出来，`cleanExpiredChildren` 还可能把这些 id 以 fork 的
  parentId 记成 cleaned。
- 修法 2：读日志时只保留 child-owned 事件——`event.seq < session.inheritedEventCount`
  的继承前缀一律跳过（root 会话 cut=0 / 无该字段时全保留；事件没有数字 `seq` 的旧
  宿主无法定位切点，保守保留）。
- smoke 回归：host catalog 空 / 抛错时从父会话日志得到子代理行（label/mode/createdAt、
  去重、cleaned 隐藏、diagnostic 排除）；fork 夹具（`inheritedEventCount=3`，继承前缀
  里两条源会话 catalog 事件）只列出 fork 自己的子会话，root 会话（cut=0 / 无字段）仍
  列出全部；TTL 清理只对 fork 自己的过期子会话调用 `cleanSubagentChain`。已用**临时
  回退**验证断言有效：把 lib 里的切点过滤改成 `return events` 后，fork 实际得到
  `['src-child-1','src-child-2','fork-child-1']`（修复后为 `['fork-child-1']`），root
  断言不受影响。

### 说明

- 版本统一为 `0.6.6`：`package.json`、`package-lock.json`（root 与 `packages[""]`）、
  `src/kernel/app.ts` 的 `BUILD_VERSION` 与 CHANGELOG / UPGRADE 同步。本版只做版本与
  文档，不改其他功能。
- 依赖审计口径保持 **runtime-only**（`npm audit --omit=dev --json`，清单只读
  `package.json` / `package-lock.json`）：`dependency_audit` 为 PASS（0 block）。
  **devDependencies 不在门禁范围内**：全量 `npm audit --json` 仍报 15 个 high，
  本版不把它写成通过，也不声称已消除。
- rc.2 适配仍是结构适配（宿主 npm registry 无 `0.2.2-rc.2`）：本版**不声称** rc.2
  真机运行，真机验证仍只覆盖 rc.1。

### 验证

- `npm run build`（`tsc`）exit 0。
- `npm run check`（`tsc --noEmit` ×2 + `check-arch` + `app-ops-check`）exit 0；
  arch-check 与 app-ops-check（79 domain ops）均通过。
- `npm test`（= `npm run smoke`，含 `npm run build`）exit 0，输出包含 `SMOKE PASS`
  （其后 `graceful exit: ok`）。
  与本版修复直接相关的 smoke 断言：
  `subagents catalog-log fallback: log-1:continuable@1000,log-2:one-shot@2000,log-3:one-shot@3000` 与
  `subagents fork heredity: fork=[fork-child-1] root=[src-child-1,src-child-2,fork-child-1] cleaned=[["fork-log","fork-child-1"]]`。
- 版本一致性：`package.json` / `package-lock.json`（root 与 `packages[""]`）/
  `BUILD_VERSION` 均为 `0.6.6`。

## [v0.6.5] — 2026-11-12

### Changed · 工程标准化（npm 脚本 / 门禁配置）

- `package.json` 新增标准脚本 `test`（= `npm run smoke`）与 `lint`（= `npm run check`），
  与上游工程套件的 quality-gate 命令集合对齐；原有 `build` / `check` / `smoke` / `e2e`
  语义不变，`test` / `lint` 只是别名，不产生递归调用。
- 版本统一为 `0.6.5`：`package.json`、`package-lock.json`、`src/kernel/app.ts` 的
  `BUILD_VERSION` 与 CHANGELOG / UPGRADE 同步。
- 门禁配置随上游 0.8.8 套件标准化：interaction-gate 与 quality-gate 已对齐
  （interaction 只保留项目级允许键，本工程 `unmappedWorkspace=local`，不启用
  IM 审批；quality 使用 `npm test` / `npm run lint` / standards）。supply-chain-gate
  的依赖审计改为 **runtime-only**：`deps.manifests` 只读 `package.json` /
  `package-lock.json`，`deps.auditCommands` 为 `npm audit --omit=dev --json`；
  `dependency_audit` 因此 PASS（0 finding、0 block）。**devDependencies 不在门禁
  范围内**：全量 `npm audit --json` 仍报 15 个 high（`@deepseek-ai/dsh-*` 开发
  依赖链与 `zod`），本版不把它算作通过，也不声称已消除。
- 内置命令表保持 **83** 条，`docs/COMMANDS.md` 与 README 同步（由 smoke 断言）。

### Added · rc.2 适配

- `/subagents` 在 rc.2 下先取非递归的 `subagents.listChildren`，再用
  `subagents.listDescendants` **有界补齐**具名/多层子代理的 `name` / `path` / `depth`；
  rc.1 的 `listChildren` 与会话头扫描始终是可用回退（递归目录超时/抛错即降级）。
- `subagent/start` 使用 rc.2 的 `parentSessionId` 路由；有 `name` 时用它作为标签。
- 新增 `/team [on|off|tasks]`：切换 rc.2 AgentTeam、查看共享任务板；宿主未装配
  `agentTeams` 时明确提示。
- 新增 `/worktree [new|list|restore|diff]`：调 rc.2 `worktrees` 创建/恢复 checkout，
  `list` 读 `worktree` projection，`diff` 显示相对 base 的 git diff；不承诺 host
  未公开的删除操作。
- `/mcp` 增加 `status` / `restart <server>` / `probe <server>`，走 rc.2
  `mcpManager`；配置增删仍由 loader/插件负责。
- `/files search <关键词>`：有界文件名/路径搜索 picker，选中直接在新 tab 打开。

### Fixed · rc.1 上 /subagents 因递归目录挂起

- 根因：`listSubagentChildren` 无条件先 `await subagents.listDescendants`；rc.1 的递归
  目录会逐个 `observe` 子会话，子会话 query 未就绪时该 Promise 永不 settle，
  `/subagents`（以及会话切换时的 `seedRunningSubagents`）随之挂死。
- 修法：先取**非递归**的 `listChildren`；rc.2 的递归目录只作为**有界补齐**
  （`name`/`path`/`depth`），且只在有 direct 行可补齐、或 direct 面失败时才尝试。
  两次宿主调用都传 `AbortSignal.timeout(1500ms)`，并用 deadline race 兜底（宿主完全
  忽略 signal 时也会释放），最坏路径约 3s；超时/抛错降级为 direct 列表，再降级为
  持久化 header 扫描。`/subagents` 的选择、清理、续聊语义未改。
- smoke 回归：`listDescendants` 监听 abort 后 reject（永不 resolve），断言在 1.5s 内
  降级到 direct、pending 调用被 abort、总耗时 <3s；另有一条宿主完全忽略 signal 的
  用例，断言经 header 回退在 3s 内返回，且 `listChildren` 也收到 `AbortSignal`。

### Fixed · rc.1 直接目录行（无 `kind`）被整批丢弃

- 根因：rc.1 的 `listChildren` 返回的是**原始 catalog 行** `{ id, createdAt, mode, label? }`
  （宿主自己的 `SubagentCatalogEntry` 类型），**没有 `kind` 字段**；`childOf` 用
  `e.kind !== 'child'` 直接丢弃，于是 rc.1 上 catalog 行永远进不了 `/subagents`，
  列表只能靠持久化 header 兜底（丢 `mode`、丢 catalog 顺序，`continuable` 的孩子
  也因此不给续聊选项）。
- 修法：判定收敛到 `isChildRow` —— `kind === 'diagnostic'` 一律丢弃，`kind === 'child'`
  照旧，**无 `kind` 但带合法 `id` + catalog `mode`**（`one-shot` / `external` /
  `continuable` / `unknown`）的行按 direct child 映射；`fromCatalog` 的「宿主给了
  child 行」判断同步改为 `isChildRow`，因此 raw 行不会再被误判成"这一面没有答案"
  而穿透到 header 扫描。`mode: 'unknown'` 仍是真实直系子会话（宿主只是读不到它的
  descriptor），照常列出，但不会出现"继续对话"选项。
- `createdAt` 优先取行内 `entry.createdAt`（rc.1 raw 行带），否则回退
  `createdAtOf(id)`（rc.2 递归行把该字段丢掉了）——TTL 清理与年龄标签都依赖它。
- smoke 回归：真实 rc.1 形状（无 `kind`、含 `label`/`mode`/`createdAt`，另有 tagged
  与 untagged 两条 diagnostic）必须逐行列出且保留 `label`/`mode`/`createdAt`、
  且**不得**回落到 header；另断言 `createdAt` 的优先级（行内优先、header 兜底）。
  已用临时回退验证断言有效：改回 `kind === 'child'` 时实际得到 `['hdr-only']`
  而非 `['raw-1','raw-2','raw-3','raw-4']`；改成只读 header 时四行 `createdAt`
  全变 `undefined`。

### 说明

- **本版不含 `/subagents` 空 catalog 兜底修复**：v0.6.5 标签（`ee71721`）在修复提交
  `d9945cd` 之前创建；该修复随 **v0.6.6** 发布（见上）。
- rc.2 目前只有 GitHub release，npm registry 仍无 `0.2.2-rc.2`。本次以 rc.2 源码
  /发布说明做结构适配，**真机验证仍只能覆盖 rc.1**；等 rc.2 可安装后再跑隔离 profile。
- 其余 rc.2 功能（Web 侧栏的 Git worktree 审阅面板、桌面更新渠道、Web 侧栏/右键/
  定位等）属于 Web/桌面专属，未伪装成 TUI 支持。

### 验证

- `npm test`（= `npm run smoke`）/ `npm run lint`（= `npm run check`）/ `npm run build` /
  `npm run smoke` 全部 exit 0；smoke 覆盖 rc.2
  结构用例：子代理目录（listChildren 先行 + listDescendants 有界补齐/name/path/depth、
  rc.1 递归目录永不 settle 的 1.5s 降级与会话头回退）、
  `subagent/start` 的 parentSessionId 路由、AgentTeam、worktree new/list/restore/diff、
  MCP status/restart/probe、`/files search` picker+新 tab，以及 83 条命令表与
  `docs/COMMANDS.md` 的一致性断言。
- 宿主为 `dsh 0.2.2-rc.1`（`dsh --version`）；**rc.2 真机未运行**（npm registry 无该
  版本），只按 `dsh-v0.2.2-rc.2` tag 源码核对服务/类型形状。
- rc.1 隔离 profile 启动本次未执行：当前沙箱禁止写
  `~/.dsh/profiles/<name>/cordis.yml`（EPERM，workspace-write 限制）；
  smoke 内置的等价 headless nvim 启动通过，真实终端可跑 `npm run e2e` 复核。
- 供应链审计：`npm audit --omit=dev --json` exit 0（0 漏洞，仅生产依赖），
  对应 `dependency_audit` PASS（0 block，清单无变更）；全量 `npm audit --json`
  exit 1、15 个 high **全部来自 devDependencies**，不在门禁范围内，未计入本版
  验证结论。
- `scripts/standards-check.sh` 为 WARN（扫描达 4000 文件上限，结论不完整；无新增/
  恶化违规，不阻断）。

## [v0.6.4] — 2026-11-11

### Fixed · `always` 改为真正的自动允许

- 审批浮窗按 `a`（always）不再写宿主 `approval/policy = never`；改为在当前
  会话启用 TUI 层 auto-allow。宿主策略保持 `ask`，后续 `approval/request`
  仍进入 waterfall 并记录 `approval/asked` + `approval/decided`，只是不再弹窗，
  直接返回 `allowed-once`。
- `/yolo on|off` 现在控制同一 auto-allow；`/yolo off` 会把旧版本遗留的
  `never` 策略恢复成 `ask`，避免继续自动拒绝。
- 状态栏显示 `⚡auto`；每次自动允许在 feed 留一行通知，并写入 `/approvals`
  历史。
- auto-allow 是**会话级、内存态**：重启/重开后恢复逐项询问，避免跨会话
  静默放行。

### 验证

- `npm run build` / `npm run check` / `npm run smoke` 全绿。
- smoke 覆盖 `/yolo on` 保持 `policy=ask` 并开启 autoAllow、`/yolo off`
  关闭并恢复旧 `never`。
- dsh 0.2.2-rc.1 隔离 profile 启动正常。

覆盖提交：
[`e518f45`](https://github.com/kovey/dsh-nvim-tui/commit/e518f45)

## [v0.6.3] — 2026-11-11

### Fixed · 审批浮窗被旧浮窗误结算

- `show_approval()` 打开新审批时，若旧 `approval` 浮窗仍在，改为
  `close_float(false)` **静默关闭**。原先 `close_float(true)` 会发
  `dsh-approval-decided('n')`，而 Node 队列头已经是新请求，导致新审批被
  立刻记成 `rejected`、浮窗来不及显示。
- 新增 `approval_close_silent()`：signal abort / teardown 关闭审批浮窗时不再
  发送决定，不会误伤下一个队列项。
- 审批浮窗宽度按当前列数收敛（窄终端不再因固定 84 列打不开）。
- 审批浮窗打开失败不再只静默 settle：写入可见 notice，说明已按拒绝处理。
- `/approvals` 的 `show_lines_float` 失败不再被 `catch {}` 吞掉，改为可见错误。

### 验证

- `npm run build` / `npm run check` / `npm run smoke` 全绿。
- smoke 覆盖：旧审批浮窗存在时打开新审批不产生 `dsh-approval-decided`、
  浮窗宽度不超列数、replacement 仍可正常决定、`/approvals` 失败有提示。
- dsh 0.2.2-rc.1 隔离 profile 启动正常。

覆盖提交：
[`d29a7be`](https://github.com/kovey/dsh-nvim-tui/commit/d29a7be)

## [v0.6.2] — 2026-11-11

### Added · 插件审批接缝 `approval.pick`

- `TuiExtApi` 新增 `approval.pick(request)`；`EXT_API_VERSION` `0.1.0 → 0.2.0`。
  另一个插件可在宿主 `approval/request` waterfall 里用 `{ prepend: true }` 接管，
  复用 TUI picker；headless 返回 `'unavailable'` 且**不弹窗**，调用方据此 `next()`。
- 返回值严格使用宿主四词：`allowed-once` / `rejected` / `cancelled` / `unavailable`；
  未知 picker 值 fail-closed 为 `cancelled`。
- 不改变 TUI 自带审批浮窗：外部 answerer 返回 `next()` 时仍由 TUI 兜底；TUI 的
  内置 answerer 不会重复弹窗。

### Changed · picker 串行化

- picker 从「后来的顶掉前一个」改为**串行队列**；`ui.picker` 与 approval picker
  共享同一队列，后到的排队而不是取消前一个。
- `signal` 在排队/展示期间 abort：静默关闭 picker（新增内部
  `picker_close_silent`，不发 `dsh-picker-cancelled`）并返回 `'cancelled'`；
  不会误伤下一个审批。
- teardown 会 drain 活动 + 排队 picker，避免 host 等待悬空 promise。

### 验证

- `npm run build` / `npm run check` / `npm run smoke` 全绿。
- smoke 覆盖：headless 不弹窗、已 abort 不弹窗、允许/拒绝/取消词表、未知值
  fail-closed、picker 标题与 active 默认项。
- dsh 0.2.2-rc.1 隔离 profile 启动正常，`dsh-nvim-tui 0.6.2` 构建可加载。

覆盖提交：
[`8367d78`](https://github.com/kovey/dsh-nvim-tui/commit/8367d78)

## [v0.6.1] — 2026-11-06

### Added · 0.2.2 新功能的 TUI 载体

- **`/quote`**：读取聊天区当前行或可视选择，生成 `> ` Markdown 引用块插入
  输入框并保持焦点；超过 3 行的引用在聊天区折叠为紧凑预览，原文仍完整发送。
- **`/copy [history|last|raw]`**：把完整历史 Markdown、最后一条助手文本或
  canonical JSONL 复制到系统剪贴板（macOS `pbcopy` / Linux `wl-copy`/`xclip`/
  `xsel` / Windows `clip`）；`history` 头含会话 id、标题和原始日志路径。
- **`/steps [all|final]`**：`final` 隐藏工具/子代理/工作流步骤卡，只保留用户与
  助手正文、通知；偏好持久化，重开/重放后仍生效；`all` 恢复完整步骤。
- **`/stats [回合号]`**：按轮次显示步骤数、工具调用数、token/缓存用量和耗时。

### Changed

- `/export md` 的 Markdown 头与 `/copy history` 共用出处：会话 id、标题、原始
  日志路径。
- 命令数 77 → 81；`docs/COMMANDS.md`、README、ARCHITECTURE、STRUCTURE 同步。
- smoke 新增：引用压缩、clipboard argv、history Markdown、最后助手文本、
  步骤 final 隐藏/正文保留、turn stats fold、quote 当前行。

### 验证

- `npm run build` / `npm run check` / `npm run smoke` 全绿。
- rc1 隔离 profile 启动正常；0.6.1 构建后的 TUI 能渲染 welcome/session。
- 版本与文档：命令表 81 条，版本五处一致。

### 未覆盖（如实说明）

- 0.2.2 的 Web 专属功能（统一右键菜单、文件预览侧栏树、插件管理富文本页、
  开发者统计 Web 面板、Git worktree UI、个性化推荐、6 种新界面语言）不在
  TUI 交付范围；TUI 提供的是上面对应能力的原生等价物。
- `/quote` 的可视选择依赖 nvim 的缓冲区标记；smoke 固化的是“当前行”回退路径，
  真实可视选择建议在交互 nvim 中手工复验一次。
- 剪贴板后端只验证了命令选择矩阵；CI 不直接改写用户系统剪贴板。

覆盖提交：
[`b38a642`](https://github.com/kovey/dsh-nvim-tui/commit/b38a642) ·
[`19b68f0`](https://github.com/kovey/dsh-nvim-tui/commit/19b68f0)

## [v0.6.0] — 2026-11-06

宿主锚点前移到 **dsh 0.2.2-rc.1**，并声明支持整个 **v0.2.2** 系列
（`>=0.2.2-rc.1 <0.3.0`）。这是**不兼容 0.2.1 宿主**的接口升级：0.2.2 改了
Agent 模型选择、Session Projection 注册和 tools 执行器，旧插件无法同时正确
跑在两边。

### Changed · 宿主接口适配

- `peerDependencies` / `devDependencies` 前移到 `0.2.2-rc.1`，
  `@deepseek-ai/cordis` 升到 `~4.1.0`；Node engine 对齐宿主 **>=24.9**。
- **Agent.model**：`installModelSelection(agentCtx)` 不再接收可变的
  `ModelSelectionRef`。TUI 保留自己的 `ModelRef` 表面作为代理：
  - getter 读 `agent.model.current()`；
  - setter 调 `agent.model.select()`，把选择写入 `model/selection` 事件；
  - `/model`、难度路由、识图临时切模、回合结束恢复继续按原路径工作。
- **Session Projection**：注册改为异步（宿主在服务初始化时 await）。TUI 不注册
  投影，只读：`cachedSnapshot(meta, keys)` 的旧 `inheritedEventCount` 参数已移除；
  读取优先用 `snapshot(session, [key])`，host-only 单元回退到已弃用的
  `stateOf`（兼容路径）。
- **tools 执行器**：0.2.2 把 native/PTC 执行拆成按 Agent 作用域选择的插件；
  TUI 的 `tui_command` 仍通过 `tools.register` 注册，`/mcp` 用
  `schemas(agent)` 读取工具清单。基础组合由 `dsh-base` 自带 native executor；
  PTC 由宿主 overlay/preset 决定是否启用。
- 保留 v0.5.2 的 `sessionController` 窄适配器，`/schedule` 在 0.2.2 下仍能激活。

### 验证

- `npm run build` / `npm run check` / `npm run smoke` 全绿（tsc 对着 rc1 真实类型）。
- 隔离 DSH_HOME + 本地 dsh 0.2.2-rc.1 实际启动：插件行激活，TUI 正常渲染。
- rc1 运行时探针：`Agent.model.current/select` 可用；`tools.schemas(agent)` 返回
  26 个工具且包含 `tui_command`；`schedule` 服务激活；`sessionProjections`
  可读（`todos` 为空）。
- rc1 `evaluatePluginCompatibility`：`0.2.2-rc.1` / `0.2.2` / `0.2.3` 兼容，
  `0.3.0` 拒绝。
- `npm run e2e` 能拉起 rc1 TUI 并写出 dump；本轮模型请求遇到上游
  `No available channel for model deepseek-flash` 重试，未作为模型成功证据。

### 限制

- 不支持 0.2.1 及更早宿主（Agent.model/投影/tools 接口不兼容）。
- `/preset ptc` 是否可用取决于宿主 v0.2.2 的 PTC overlay/preset；TUI 只渲染
  `tool/ptc-dispatch*` 事件。
- 0.2.2 系列后续补丁版未逐一真机验证；接口稳定，engines 声明到 `<0.3.0`。

覆盖提交：
[`8bae478`](https://github.com/kovey/dsh-nvim-tui/commit/8bae478)

## [v0.5.2] — 2026-11-03

### Fixed · `schedule` 永久 `pending (waiting for service: sessionController)`

**根因**：`@deepseek-ai/dsh-schedule` 的注入列表写死了 `sessionController`，
并在投递时只使用 `resolveAgent(sessionId)`。这个服务原本属于 Web/API 组合
（`dsh-api-session-controller` + API gateway + client connection +
file-upload）。TUI profile 没有这些行，所以 schedule 行永远处于 pending；
此前 `/deps` 只装了 `dsh-schedule`，没有补上它依赖的 controller。

**修复**：TUI 启动时提供一个**窄适配器**（`src/sessions/session-controller.ts`）：

- 已 live 的会话 → 直接返回其 Agent；
- 非 live 会话 → 走 TUI 既有的后台恢复路径 `ensureLiveSession()`（会安装
  model selection / todo guard，但**不切换当前聊天视图**）；
- 恢复失败 → 返回 `{ error }`，交给 schedule 的重试逻辑。

没有挂 `dsh-api-session-controller`：那会把 API gateway、client connection、
file-upload 整套 Web 栈拖进 TUI。适配器只实现调度器真正用到的
`resolveAgent`，是 TUI 组合专用。

**验证**：隔离 profile（rc4 + `dsh-schedule` 行）启动后，探针确认
`app.svc('schedule')` 已激活；smoke 覆盖 live session 的 `resolveAgent`。

### 升级

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.5.2"
dsh --profile <name>
```

已装过 `/deps install` 的 profile 无需重装 schedule 行，重启即可生效。

覆盖提交：
[`faf6d8a`](https://github.com/kovey/dsh-nvim-tui/commit/faf6d8a)

## [v0.5.1] — 2026-10-28

宿主兼容补丁：依赖锚点从 dsh **0.2.1-rc.2** 前移到 **0.2.1-rc.4**，TUI 运行时代码
零改动。rc.3/rc.4 的官方变更集中在 Web 侧栏、ACP stdout 与账号模型列表，本插件
可达的类型面没有变化。

### Changed · 宿主锚点前移

- `peerDependencies` / `devDependencies` 的 15 个 `@deepseek-ai/dsh-*` 包全部
  前移到 `0.2.1-rc.4`；`@deepseek-ai/cordis` 从 `~4.0.4` 升到 `~4.0.5`。
- 移除 `@deepseek-ai/dsh-invariants`：该包没有 rc.4 发布，且 rc.4 的
  `dsh-agent` / `dsh-tools` 已不再把它列为 peer（rc.2 时代遗留的 devDependency）。
- 重新生成 `package-lock.json`，无 `0.2.1-rc.2` 残留。
- `engines.dsh` **保持** `>=0.2.0-rc.2 <0.2.2`：不因补丁版升级而收窄已验证范围；
  0.2.2 / 0.3.0 仍未验证，故意不声明兼容。
- README 兼容矩阵补充 0.2.1-rc.3 / 0.2.1-rc.4 实测。

### 兼容性验证

| 检查项 | 结果 |
|---|---|
| rc4 `dsh-app-boot` 的 `evaluatePluginCompatibility()` | rc.2 / rc.3 / rc.4 均返回 `undefined`（兼容） |
| 本插件消费的 8 个核心包 + 11 个可选 host 包 `lib/` diff | rc.2 → rc.4 **无差异**（仅 package.json 版本号变化） |
| `tsc` 对着 rc.4 真实 `.d.ts`（build / check） | **通过** |
| `npm run smoke`（终端视图 / PTC / CLI / 审批等全量回归） | **通过** |
| 隔离 DSH_HOME + 本地 dsh 0.2.1-rc.4 启动 | 插件行正常激活，TUI 渲染 prompt 并写入 session |
| 完整真机 e2e | 未完成：隔离 home 没有 API key，host 报 `MISSING_CREDENTIAL`；**不是插件兼容失败** |

### 未验证

- 真实模型回合的完整 e2e（需要把 API key 放进隔离 home 或真实终端环境）。
- 0.2.2 / 0.3.0：仍未验证，`engines.dsh` 上界保持 `<0.2.2`。

覆盖提交：
[`91274f3`](https://github.com/kovey/dsh-nvim-tui/commit/91274f3)

## [v0.5.0] — 2026-10-26

本版集中补齐 7 个能力面：审批详情/自定义问答、交付物与宿主改动快照、原始日志与
会话反馈、设置/账号、定时提醒与持久终端、PTC/CLI、文件/大纲/Cordis/MCP。
命令数 **68 → 77**。宿主锚点**不变**（仍为 dsh 0.2.1-rc.2；`engines.dsh` 仍为
`>=0.2.0-rc.2 <0.2.2`），无破坏性 API 变更。

### Added · 审批与提问

- 审批浮窗消费 `callId` / `displayReason`，从 feed 的 `tool/call` 取原始参数并
  pretty-print；审批时能看到**具体命令/路径**，而不只是一行 reason。
- 提问浮窗新增 `<C-e>` 自定义文本，随 `selected` 一起回传；plan review 的
  “Keep planning + 反馈”与 `ask_user_question` 的 Other 可用。

### Added · 交付物与改动

- 消费 `deliverables/presented`：`/deliverables` 以 `present` 声明为准，再合并
  写/改工具的路径启发式；相对路径按会话 cwd 解析，并显示描述。
- `workspace/changes`：`/changes` 优先展示宿主 per-turn 快照（git + 整文件），
  可查看宿主 hunk 对比；同时保留 diff 账本中更早的改动。`/deps` 新增
  `workspace-changes` 可选行。

### Added · 导出与反馈

- `/export log [path]`：按宿主 canonical JSONL 结构导出 header + 全部事件；
  `/export md` 仍导出渲染转录。
- `/feedback [分类] <文本>`：调用 `sessionFeedback.record`，支持 7 个宿主分类；
  无参数弹分类选择器 + 文本输入；新增通用 `vim.ui.input → Node prompt` 桥。

### Added · 设置与账号

- `/settings form [ns]`：选命名空间与顶层字段，按布尔/数字/JSON/字符串类型化
  写入（带 revision）；敏感字段拒绝回显。
- `/settings key`：打开 `.credentials.yaml`（不存在则创建 0600 空 refs 文档）。
- `/account [login|logout|usage|topup]`：账号状态/资料/钱包、浏览器登录与退出。
  修正了宿主服务名（`deepseekAccount`，不是 `account`）。

### Added · 定时提醒与持久终端

- `/schedule`：新建向导（延时/定时/固定间隔/每天/每周/Cron）、编辑、删除、投递
  历史、跨会话 catalog；全部走宿主 `ctx.schedule`，提醒绑定原会话。
- `/terminal`：宿主 `ctx.terminals` 的 PTY 控制台。split 内渲染 scrollback，
  `<CR>` 行输入、`<C-c>` SIGINT、`K` kill、`q` 关闭视图；`/terminal shell`
  提供 nvim 原生 `:terminal` 的完整交互 fallback。
- 两者依赖可选 host 行：`dsh-schedule` / `dsh-terminal` + `dsh-terminal-bash`。
  首次使用前跑 `/deps install`（`/deps` 已能检查 terminal-bash 后端）。

### Added · PTC、图片与启动参数

- PTC `run_code` 的 `tool/ptc-dispatch-start` / `tool/ptc-dispatch` 渲染为父调用
  下的嵌套 🔧/✓ 行（含耗时/结果预览）。
- `image/offload` 显示被省略的图片数量，并说明原始附件仍在会话日志。
- 启动参数：`--resume <id>`、`--continue`、`--model <provider/model>`、
  `--permission <name>`、`--help`、`--version`；未知参数报错退出 2。
  dsh launcher 的 `--patch/--from-default-profile/--dump-*` 可出现在 profile
  名之后，解析时先剥离，不会误判为 app 参数。

### Added · 文件、大纲与检查

- `/files [目录]`：nvim netrw 文件树（split，注册 layout guard 所有权）。
- `/preview <路径>`：文本/源码只读浮窗；图片/PDF/Office/二进制显示元数据 +
  系统打开。
- `/upload <路径>`：经 `attachments.saveFile` 变成 durable `file` block，随下一条
  消息发送；`/upload clear` 清空。
- `/outline`：回合大纲（首条提示/步数/工具数/结束原因），Enter 打开该回合的
  `/trajectory`；`/trajectory [回合号]` 支持指定回合。
- `/cordis [inventory|snapshot]`：动态 Cordis 插件只读检查。
- `/mcp [tools|config|resources]`：工具清单、loader 中的 server 行配置、资源能力
  说明。

### Fixed

- `/account` 读取正确的宿主服务名 `deepseekAccount`。
- `activeSessionCwd` 优先读 `workingDirectory` 服务；`/cwd` 后 `/files`、`/preview`、
  `/upload`、`/deliverables` 的相对路径不再落到旧目录。
- 终端 split 失败不再替换聊天 buffer；重附着不再泄漏轮询 timer。
- `/schedule`、`/terminal`、`/changes` 对可选服务方法缺失给出明确提示；
  `workspaceChanges.summary` 抛错时回退 diff 账本。
- 会话切换统一取消 `promptLine`，避免 feedback/schedule 向导悬挂；
  `pendingFiles` 纳入切换清理与提示。
- CLI launcher flags 回归修复（见上）。

### 验证与限制

- `npm run build`、`npm run check`、`npm run smoke` 全绿；`docs/COMMANDS.md` 与源码
  注册表均为 77 条；文档链接/围栏检查通过。
- 真机 e2e 未完成：当前沙箱禁止写 `~/.dsh/profiles/nvim-tui/cordis.yml`（EPERM），
  属 workspace-write 权限限制；真实终端可跑 `npm run e2e`。
- `/schedule`、`/terminal` 的真实宿主服务需先 `/deps install` 并重启/HMR；
  `/account login` 的浏览器 OAuth 流程未真机验证；`/preview` 的图片/PDF 走系统
  打开；`/mcp config`、`/cordis` 为只读检查；新增文案的 en 字典尚未逐条补齐。

覆盖提交：
[`ffe4926`](https://github.com/kovey/dsh-nvim-tui/commit/ffe4926) ·
[`c90141d`](https://github.com/kovey/dsh-nvim-tui/commit/c90141d) ·
[`87b6da5`](https://github.com/kovey/dsh-nvim-tui/commit/87b6da5) ·
[`1729812`](https://github.com/kovey/dsh-nvim-tui/commit/1729812) ·
[`16e0fe5`](https://github.com/kovey/dsh-nvim-tui/commit/16e0fe5) ·
[`976ba7c`](https://github.com/kovey/dsh-nvim-tui/commit/976ba7c) ·
[`81a5313`](https://github.com/kovey/dsh-nvim-tui/commit/81a5313) ·
[`959fef5`](https://github.com/kovey/dsh-nvim-tui/commit/959fef5) ·
[`ed67915`](https://github.com/kovey/dsh-nvim-tui/commit/ed67915) ·
[`6c09e9e`](https://github.com/kovey/dsh-nvim-tui/commit/6c09e9e) ·
[`3541ae6`](https://github.com/kovey/dsh-nvim-tui/commit/3541ae6)

## [v0.4.14] — 2026-10-19

### Added · `/cwd` 会话工作目录（查看 / 切换）

dsh **0.2.1** 新增 `working_directory`（工具 + SDK seam）：`workingDirectory.set(agent, path)`
可改变**单个会话**的目录，而**不影响已有进程或权限** —— 正是 TUI 用户想要的"保留这轮对话，
换到别处继续"。此前目录在会话创建时固定，想换地方只能新开会话。

- `/cwd` → 显示当前目录；`/cwd <路径>` → 切换（相对路径按 `cd` 语义相对**当前**目录解析）
- 目录**每次从服务重读**，不缓存 `session.header.cwd` —— 后者是**原始**目录，`set` 之后会过期
- 宿主拒绝的路径（不存在等）**原样转述宿主的原因**，不自己编（ENOENT / ENOTDIR / 权限是三种修法）
- **没有该服务时明确说"不支持"而不是"失败"** —— 免得让人去找不存在的 bug

实测（0.2.1-rc.2 真机）：运行时 `workingDirectory` 存在且 `get`/`set` 均为函数。

### Changed · 兼容判定改用 `engines.dsh`（本次最要紧的一条）

0.2.1 起宿主判定第三方插件兼容性时**优先看 `engines.dsh`，声明了它 `peerDependencies` 就被
完全忽略**（源码：`dsh-app-boot` 的 `unmetRequirements`）。注释还写明 **prereleases 参与范围匹配**。

于是把精确 peer 换成范围 `>=0.2.0-rc.2 <0.2.2`，用宿主自己的
`evaluatePluginCompatibility()` 实测：

| 宿主 | 精确 peer（改前） | `engines.dsh` 范围（改后） |
|---|---|---|
| 0.2.0-rc.2 | ❌ 不兼容 | ✅ 兼容 |
| 0.2.1-rc.1 | ❌ 不兼容 | ✅ 兼容 |
| 0.2.1-rc.2 | ✅ 兼容 | ✅ 兼容 |
| **0.2.2** | ❌ | ❌ **（未验证，故意不收）** |

**上界取 `<0.2.2` 而非 `<0.3.0`**：只声明**实际验证过**的范围。0.2.0→0.2.1 就改过安装机制，
声称 0.2.x 全兼容是没有依据的。

### Changed · 宿主锚点前移（0.2.0-rc.2 → 0.2.1-rc.2）

> 本版与 v0.4.13 **同一次适配**；v0.4.13 未单独发布，内容并入本版。

peer 是精确版本，故与 0.2.0-rc.2 宿主**不匹配** —— 请一起升级。
（0.2.1-rc.2 在 `next` dist-tag 上；`latest` 仍是 0.2.0-rc.2。）

### 适配结论：**代码零改动**

官方 release notes 只有两条（DeepSeek-V4.1-Flash-1017 上线、DeepSeek Search 与 Fetch API 可在
网页搜索设置中开启），但**类型面有 38 个文件变化**，所以以代码 diff 为准：

| 检查项 | 结果 |
|---|---|
| `dsh-llm` peer 键集合 | **无变化** |
| `dsh-agent` peer | 去掉 `@deepseek-ai/dsh-invariants`（本插件不引用） |
| `dsh-tools` peer | 去掉 `invariants`，**新增 `@deepseek-ai/dsh-working-directory`**（随宿主安装） |
| `MessageSourceMap`（`content.d.ts`） | **哈希完全相同** ⇒ `/todo` 守卫的 `source.kind` 不受影响 |
| 我们导入的全部符号 | 均仍在（`createUserMessage`/`createToolResultMessage`/`defineTool`/`installModelSelection`/`BlockAssembler`/`StreamChunk`/`ContextFormed`） |
| **`tsc` 对着 0.2.1-rc.2 真实 `.d.ts`** | **通过** |

新增导出均为**可选能力**，不接入不影响正确性：`PluginRecord`/`appendPluginRecord`/
`PluginRecordMap`（会话日志的插件记录）、`PtcCalls`（PTC 调用串行化）、
`LlmCallControls`/`ConfigureCall`/`LlmNativeAuth`（按次生成参数）。

**未接入的新功能（如实说明）**：本条 release 的两项都是**宿主/适配器层**能力 ——
`DeepSeek Search & Fetch` 在插件可达的类型面里**没有对应导出**，`V4.1-Flash-1017` 是模型 id
（我们的价格表有 `/flash/i` 兜底匹配，无需硬编码）。故 TUI 侧**没有可接的钩子**，
不虚构"已支持"。

### ⚠️ 升级宿主会连带跳过锚在旧版的插件

升级到 0.2.1-rc.2 后，本机 profile 里 **9 个插件被跳过**：

```
dsh: skipping profile bundle "dsh-memory": Plugin dsh-memory@0.3.1 is incompatible
    with dsh 0.2.1-rc.2: requirements {"@deepseek-ai/dsh-agent":"0.2.0-rc.2", …}
```

（`dsh-audit-trail` · `dsh-evidence-gate` · `dsh-knowledge-base` · `dsh-memory` ·
`dsh-orchestrator` · `dsh-quality-gate` · `dsh-role-guard` · `dsh-spec-gate` ·
`dsh-test-design-gate`）

**两处容易误判的细节**：

1. 报错字段从 `peerDependencies` 变成了 **`requirements`** —— 用旧字样 grep 会漏。
2. 即使写成范围（如 `>=0.2.0-rc…`）**也仍会被跳过** —— prerelease 的范围**不跨 rc**，
   与本仓此前记录的经验一致。

**这不是本插件的缺陷**（本插件未被跳过）。每个锚在旧版的插件都要各自前移。
### 未接入（如实说明）

- **DeepSeek Search & Fetch**：插件可达的类型面里**没有对应导出**（宿主/适配器层能力）。
- **极简模式的 `/compact`**：本插件早有 `/compact`（走 `compaction` 服务），无需动。
- **`PluginRecord`/`appendPluginRecord`**（会话日志插件记录）、**`LlmCallControls`**
  （按次 temperature/maxTokens/stop）：均为可选能力，不接入不影响正确性。
- **`conversation.input.model.label` Slot**：Web 端概念，TUI 无 slot 机制。

### 验证

- `tsc` 对着 0.2.1-rc.2 真实 `.d.ts` 通过；全量门禁 check / smoke / i18n 全绿。
- 真机 e2e（宿主 0.2.1-rc.2）：横幅 `0.4.14`、`did not activate` = 0、本插件未被跳过。
- `/cwd` 的断言做了**可编译的变异验证**：把 `installCwdCommand(app)` 改成 `void installCwdCommand`
  后断言精确失败（首次用删除调用的变异触发 `TS6133` 编译失败，属**无效变异**，已换掉）。

覆盖提交：
[`efbf487`](https://github.com/kovey/dsh-nvim-tui/commit/efbf487) ·
[`a06fcbd`](https://github.com/kovey/dsh-nvim-tui/commit/a06fcbd) ·
[`bdaf2e2`](https://github.com/kovey/dsh-nvim-tui/commit/bdaf2e2)

## [v0.4.12] — 2026-10-13

### Added · `/models` 显示宿主的图像能力判定

每个模型行末尾加能力标记：**`🖼`** = 宿主报告支持图像；**`?`** = 宿主**没有**该模型的模态
信息；无标记 = 宿主明确报告**仅文本**。

**为什么是三态而不是布尔**：`?` 与"仅文本"是**两种不同的失败** —— 前者是没查到（配置 key /
命名空间不对、模型 id 不匹配），后者是查到了但宿主认为不支持。混为一谈会让排查方向彻底
跑偏。（动机见下条。）

### Fixed · 改动对照（`/diff`）：四连修

`/diff` 选中文件后"按 Enter 没反应"，逐步定位并修掉了**四个各自独立**的问题：

1. **对照开在标签页里，而插件强制 `showtabline=0`** —— 于是"打开了"但**没有任何视觉提示**，
   看起来就是没反应。真机 trace 证明命令、picker 回值、Map 查找、调用**全部成功**，
   问题纯粹在可见性。现改为**浮动窗**。
2. **浮窗不能被 `vsplit`**（实测：在浮窗里 `vsplit` 分割的是**它下面的标签页布局**，
   得到一个 136×2 的细缝）。现改为**两个并排的独立浮窗**。
3. **两栏可以编辑**，与插件里其它只读弹窗不一致。现复用既有的 `lock_popup_buffer`
   （`nomodifiable` + Nop 全部编辑键与 jumplist 键）。
4. **默认进了插入模式**（`/diff` 从输入框触发，浮窗继承了它），于是 `h/j/k/l` 是在插入字符。
   现在交出焦点后按一次**真实 `<Esc>`** —— 不用 `:stopinsert`，因为本仓已文档化它在
   **焦点切换后会静默失效**，而这里正是一次焦点切换。

另：本仓 `popups.lua` 顶部补了**「新增浮窗的 5 项约定」清单**（只读锁 / 退出插入模式 /
显式交出焦点 / footer / 居中 helper），并记录这四条是怎么被逐个踩出来的。

### 已知限制（未解决，如实标注）

**两个独立浮窗之间无法用 `scrollbind` 联动** —— `scrollbind` 绑定的是同一标签页**布局内**的
窗口，浮窗不在该布局里。因此 `]c`/`[c` 跳改动时两侧同步，但**自由滚动长文件时可能错位**。
手写的 `winrestview` 镜像试过并放弃（无 `WinScrolled` 守卫会抖），未发半成品。

### 验证

门禁 check（含 arch-check / app-ops-check）/ smoke / i18n 全绿。
本轮新增/改写的断言都做了**变异验证**，其中两次反过来证明了 bug 真实存在：
移除浮窗的 `<Esc>` 后断言的**实际值就是 `'i,true'`**（模式确实为插入）；
移除 `lock_popup_buffer` 后实际值 `false,false,false,false,true,false`。

覆盖提交：
[`6a74438`](https://github.com/kovey/dsh-nvim-tui/commit/6a74438) ·
[`7da5ca4`](https://github.com/kovey/dsh-nvim-tui/commit/7da5ca4) ·
[`8a8b383`](https://github.com/kovey/dsh-nvim-tui/commit/8a8b383) ·
[`8051e97`](https://github.com/kovey/dsh-nvim-tui/commit/8051e97) ·
[`76bfb7f`](https://github.com/kovey/dsh-nvim-tui/commit/76bfb7f) ·
[`35ca5ad`](https://github.com/kovey/dsh-nvim-tui/commit/35ca5ad)

## [v0.4.11] — 2026-10-12

### Added · 接入官方命令注册表（命令行里也能用了）

`@deepseek-ai/dsh-commands` 提供 **`ctx.commands`**（`CommandRuntime`）：插件用它注册斜杠
命令，由 `dsh-base` 无条件装配（故**无需改动 profile**）。本插件此前**从不看这张表** ——
别的插件注册的命令，TUI 里既补全不出也执行不了。

现在官方命令与 TUI 自己的命令**共用一套体验**：

- **并进同一个补全目录**：输入 `/` 就能补全到官方命令（`/kb` 等）。放进单独的 `/commands`
  命令里是不够的 —— 那样"能列出、却补全不出"。
- **提交路径会问这张表**：TUI 注册表未命中时先问官方注册表，被接受即执行；`/commands <名称>`
  也可直接执行。（`execute` 返回 `undefined` 表示**准入未通过**，不是失败 —— 两者分别提示。）
- **`/commands`** 列出官方注册表（`＋` = TUI 之外、`·` = 与 TUI 同名），选中**填入命令行**
  而非立即执行 —— 否则参数永远填不进去。

三条边界（每条都防一种静默出错）：

1. **同名不覆盖**：插件不得在菜单里劫持 `/sessions`；
2. **没声明 `input.hint` 就不编造参数**（凭空冒出占位符是撒谎）；
3. 官方侧**只有自由文本 hint**（无结构化文法），故映射为 `free` 参数：**显示该填什么，
   但不假装能枚举**它从未声明的选项。

### Fixed · 启动时无 agent，官方合并不再被永久跳过

真机取证（代码正确却完全不生效）：

```
catalog-official service=ok agent=none       ← 只推了一次，且那时没有会话
```

boot 的目录推送跑在 `resumeOrCreate()` **之前**，于是官方合并被跳过**且再不重试**。
现由 `App.officialCatalogPending` 记住"这笔债"，`retryOfficialCatalog()` 在 `switchTo`
（`activeId` 设置之后）与 `resumeOrCreate()` 之后**仅欠着时**偿还。修复后同一处打出
`listed=6 added=2` —— 逐一核对：官方 6 条 = `compact`/`goal`/`feedback`/`kb` + 2 条基础
记录，其中 `/compact` `/goal` 因同名被保护跳过，**新增的正是 `/feedback` 与 `/kb`**。

### Fixed · `/changes` 选中按 Enter 没有反应

跨命令派发时少了前导斜杠：spec 注册名是 `/diff` 而派发传了裸名 `diff`，查找失配后**静默
return**（零输出，故从外部看就是"按了没反应"）。已归一化名称、**失配时明确报错**，并加
源码级守门（派发目标必须以 `/` 开头、失配必须被报告、目标必须真的注册）。

### 验证

真机闭环（真实 PTY，宿主 0.2.0-rc.2）：诊断两次推送（`agent=none (pending)` →
`listed=6 added=2`）；门禁 check（含 arch-check / app-ops-check）/ smoke / i18n 全绿。
官方合并的三条规则与 `runOfficialCommand` 的格式约定均有断言，并各做了**能编译的**变异
验证（`if (false)` 之类触发 TS7027 的变异无意义，已弃用）。

覆盖提交：
[`848be4a`](https://github.com/kovey/dsh-nvim-tui/commit/848be4a) ·
[`a6e15d0`](https://github.com/kovey/dsh-nvim-tui/commit/a6e15d0) ·
[`64a969b`](https://github.com/kovey/dsh-nvim-tui/commit/64a969b) ·
[`af044f4`](https://github.com/kovey/dsh-nvim-tui/commit/af044f4) ·
[`8a6194e`](https://github.com/kovey/dsh-nvim-tui/commit/8a6194e) ·
[`8012ecf`](https://github.com/kovey/dsh-nvim-tui/commit/8012ecf)

## [v0.4.10] — 2026-09-28

覆盖提交：
[`1d3a266`](https://github.com/kovey/dsh-nvim-tui/commit/1d3a266) ·
[`eda92b1`](https://github.com/kovey/dsh-nvim-tui/commit/eda92b1)

> **宿主锚点前移**：本版锚定 **dsh 0.2.0-rc.2**（rc.2 已成为 `latest`）。
> peer 是精确版本，故与 0.2.0-rc.1 宿主**不匹配** —— 请一起升级。

### Added · `/changes` —— 列出本会话改动过的所有文件

现有两个命令都答不了"本次任务改了哪些文件"：`/deliverables` 只覆盖**本回合**产出，
`/diff` 只覆盖**单文件**的最近形状（且按路径**只留最新** —— 一个文件改三次看起来
只改过一次，前两次的形状已经没了）。

本版新增**会话级改动账本**（`src/kernel/change-ledger.ts`）：每个路径一行，带
改动**次数**、跨多次 diff **求和**的增删行、首次/末次时间、以及新建/修改/删除状态。
**只存元数据、绝不存文件内容** —— 长会话不能让它长成第二份仓库；按
`WeakMap<FeedRenderer>` 分会话，历史不跨会话泄漏。

`/changes [路径]` 列出汇总并在选中时直接进 `/diff` 的左右对照（看完列表的下一步
就是看改动，不该再敲一条命令）。状态用三条明确规则汇总（首次/末次两种事实分开记录）：
在此新建且仍在 → `added`（说成 `modified` 会掩盖"是这个任务把它创建出来的"）；
现在没了 → `deleted`；其余 → `modified`。

### Changed · 宿主锚点前移

- **peer 锚点 0.2.0-rc.1 → 0.2.0-rc.2**（peer 3 个 + devDependencies + lock 同步）。

### 适配结论：rc.1 → rc.2 **对插件面零差异**（代码零改动）

双版本 tarball diff（`dsh-agent` / `dsh-llm` / `dsh-tools` / `dsh-session`）：

| 检查项 | 结果 |
|---|---|
| peer **键集合** | 三个包差异 **0 行** |
| `lib/types` 逐文件内容 | 四个包**各 0 个文件不同** |

即：rc.2 的改动全部落在**宿主与 Web/桌面侧**，插件依赖的类型面与 peer 声明**逐字节相同**。
本次只是锚点字符串前移。（并核对了下载到的是两个**真实不同**的版本 —— 对不存在的目录
做 diff 同样会得到 0，那会是个假结论。）

类型面已用 **rc.2 的真实 `.d.ts` 跑过 `tsc`**（通过）。

### 验证

真机 e2e（真实 PTY，宿主 0.2.0-rc.2）：`did not activate` = 0、本插件未被跳过、
TUI 正常、`SessionFormatError` = 0、横幅 `dsh-nvim-tui 0.4.10`、
**模型相关错误 0**。

### 记录：rc.2 两条与本项目相关的官方变更（实测无影响）

- **模型目录更新至 pi-ai 0.87.1，部分旧模型 ID 被移除**（已保存的选择可能需重选）。
  实测：本机配置未触发任何 `unknown/invalid model` 错误。
- **实验性异步问答模式**（等待超时后 Agent 可继续独立工作）：仅 Web/桌面侧配置，
  **未出现在插件可达的服务面**，故 TUI 侧无需接入。

### 记录：另有两个插件需各自前移锚点

实测 `dsh-memory@0.2.2`（精确锚 `0.2.0-rc.1`）与
`dsh-chat-interaction@0.2.0`（`^0.2.0-rc.1` —— **prerelease 的 caret 不跨 rc**，
故 rc.2 同样不匹配）被 0.2.0-rc.2 跳过。与本插件无关。


## [v0.4.9] — 2026-09-28

> **宿主锚点前移**：本版锚定 **dsh 0.2.0-rc.1**。peer 是**精确版本**，故与
> 0.1.7-rc.2 宿主**不匹配** —— 宿主与插件请一起升（0.2.0-rc.1 在 `next` tag 上）。

### Added · 归档三态筛选

dsh 0.2.0 的 Web/桌面端新增归档三态筛选；本插件的 `/sessions` 此前**只有一种**模式
（已归档会话被隐藏，归档后**再也看不到**）。现已对齐：

- `/sessions all` / `/sessions only`（`hide` 是历史默认，不传即保持原行为）；未知词
  **回退默认** —— 筛选打错字不该让浏览器不可用。
- 浏览器内多一行 `🔎 筛选：…（Enter 切换）`，**仅当确有已归档会话时才出现**（否则是在
  承诺一个与当前无异的视图）；切换后重开浏览器，立即可见。

**为什么是「模式」而不是「增删 id」**：每个过滤点都在问 `archived.has(id)` 然后跳过，
而"全部"与"仅已归档"**不能**靠加/删 id 同时表达 —— "仅已归档"必须跳过**未归档**的。
所以集合保持原义、**判定方向**翻转。搞错是**静默**的：一个"仅已归档"视图若还列着活跃
会话，看起来很像对的，实际没用。判定抽成纯函数 `archiveVisible`。

**五处过滤点全部路由**是这次改动的真正风险：漏掉任一处 ⇒ "全部"模式**静默漏掉**那些会话。
守门断言（源码级：每处 `archived.has` 都必须是 `archiveVisible` 的实参，且总数固定 5）
在开发中**确实抓到了一处遗漏** —— 循环里两处相同的过滤条件，只改到了第一处。
纯函数断言看不见这个，故这层守门不是装饰。

### Added · 额度不足时区分「账号额度」与「API Key 余额」

rc2 起新增 `ACCOUNT_QUOTA` 错误码（*可通过第一方计费页补充的账号额度*），与既有的
`QUOTA`（**API Key 自己的余额**）是**两个码** —— 目的正是避免用户**充到错误的账号**。

原先的错误渲染只取 `failure.message`、**丢掉 `code`**，于是两种额度耗尽提示长得一样。
现由纯函数 `quotaAdvice(code)` 分流：`ACCOUNT_QUOTA` → 账号计费页（并**显式排除**
API Key 余额）；`QUOTA` → 为该 Key 充值；其它/无码 → **不加建议**（加错建议比不加更糟）。

### Added · 工具结果未知时不再伪装成普通失败

dsh 0.2.0 的修复说明：*已执行但结果未知的操作会提示先核实副作用，不盲目重试*。
对应 `TOOL_OUTCOME_UNKNOWN` —— 一个**结果未知**的工具调用不是普通失败：它可能**已经
生效**（run / write / 网络副作用），标成 `✗` 会诱导用户**重跑一件已经发生过的事**。

本版把这种情况单独呈现：`⚠` 标记 + 「**该操作可能已生效：先核实副作用再重试，
不要盲目重跑**」一行。判定抽成纯函数 `failureMark(code)`（导出以便直接断言），
区分 `TOOL_OUTCOME_UNKNOWN`（unknown）与 `TOOL_NOT_STARTED`（failed —— 根本没开始，
可安全重试）。

### Changed · 宿主锚点前移

- **peer 锚点 0.1.7-rc.2 → 0.2.0-rc.1**（peer 3 个 + devDependencies + lock 同步）。

### 适配结论：rc.2 → 0.2.0-rc.1 **无破坏性变更**（零代码改动）

双版本 tarball diff 取证：

| 包 | 差异 | 性质 |
|---|---|---|
| `dsh-agent` | 类型面 **0 文件不同**；peer **键集合完全相同** | — |
| `dsh-llm` | 类型面 **0 文件不同** | — |
| `dsh-tools` | 类型面 **0 文件不同**；peer 键集合完全相同 | — |
| `dsh-session` | 仅**新增导出** `ToolCallRecovery`（类型） | **纯增量** |

无移除、无签名变更。类型面已用 **0.2.0-rc.1 的真实 `.d.ts` 跑过 `tsc`**，并核对
新版独有符号 `ToolCallRecovery` 在场（确保验的不是旧类型 —— 只改 `package.json` 而
`node_modules` 仍是旧版时，`tsc` 验的是旧类型，这是"自以为适配了"的经典陷阱）。

### 验证

真机 e2e（真实 PTY，宿主 0.2.0-rc.1）：`did not activate` = 0、本插件未被跳过、
TUI 正常启动、`SessionFormatError` = 0、横幅显示 `dsh-nvim-tui 0.4.9`。

### 提示：另外两个插件也需要前移锚点

同一次实测显示 `dsh-memory@0.2.1` 与 `dsh-chat-interaction@0.1.8` 被 0.2.0-rc.1
跳过（前者精确锚 `0.1.7-rc.2`，后者的范围 `^0.1.5-rc.1 || ^0.1.7-rc.1 || ^0.1.7-rc.2`
未含 0.2.0）。**与本插件无关**，但两个都要各自发布新锚点。

覆盖提交：
[`4773661`](https://github.com/kovey/dsh-nvim-tui/commit/4773661) ·
[`c3aca1b`](https://github.com/kovey/dsh-nvim-tui/commit/c3aca1b) ·
[`0534a19`](https://github.com/kovey/dsh-nvim-tui/commit/0534a19) ·
[`cf001b5`](https://github.com/kovey/dsh-nvim-tui/commit/cf001b5)

> 注：`cf001b5` 是 v0.4.8 的发布提交，它落在 `v0.4.8` tag **之后**（CHANGELOG 段先写、
> tag 后打），故归入本版。v0.4.7/v0.4.8 两段有同样的历史遗留（各自的发布提交落在自身
> tag 之后），**已发布版本不改写**。

## [v0.4.8（2026-09-28）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.4.8)

> **升级两步都要做**：本版同时带来**宿主锚点前移**（rc.2）与**一批新功能**。
> peer 是精确版本，故本版与 0.1.7-rc.1 宿主**不匹配** —— 宿主与插件请一起升。

### Added · 命令参数补全（本版主要功能）

选择命令后按 <Tab> 现在能**补全子命令与固定参数**，输入框上方还会浮动提示"该填什么"。

- **复用同一个选择框**：`/plugin` + <Tab> 弹出 `install|update|remove|list`，边打字边收窄，
  选中即插入（不重复已输入的前缀）。参数补全不是新菜单 —— 是同一个菜单。
- **文法是一棵树，不是平铺列表**：`oneof.byValue` 给每个子命令**自己的**参数表，
  **空表 = 终止**。这让 `/plugin list`（不接受任何后续参数）之后**不再提示参数** ——
  平铺模型做不到这点，会持续误导。
- **34 条带参数命令全部覆盖**（`src/kernel/command-args.ts` 集中一张表 + 命令内联优先）。
  自由的文本/路径只提示不补全；`/model` `/permission` `/preset` 暂只提示（候选需问服务，
  给错的候选比不给更糟）。
- **接入点选在 `CM.update()`**：所有输入路径都汇聚于此，**包括空格后菜单关闭的那一刻**
  —— 那正是最需要提示的时候。
- **flag 与位置无关**：`--latest` 写在 spec 之后也能被给出（实测需求）。

### Added · P0

- **`/tasks log <job-id>` —— 后台任务实时输出**。注册表原本只给状态/进度，看不到任务在
  输出什么。现在每 700ms 增量读取 `JobView.output.spillPaths` 指向的完整流，把尾部推进
  **既有的进度浮窗**（与插件安装同一个 —— 再写一个浮窗就是再写一套关闭/拆解 bug）。
- **`/deliverables` 交给系统程序**。产物不再只能在 nvim 标签页打开：`O` 用系统程序打开、
  `R` 在文件管理器中显示（PDF/图片在 nvim 里没有用）。平台映射抽成**纯函数且平台可传参**，
  未知平台**不给动作而不是给一个坏的**；Lua 侧用 `jobstart`（非 `:!`）——不阻塞、不经 shell。
- **`/plugins:set` 启停 profile 条目**。Web 插件页能开关是因为它拥有 settings store；
  本插件没有 —— profile 的 `cordis.patch.yml` 就是那个开关。所以只改**一行**（注释掉条目的
  ``- id:`` 行）。安全规则：**符号链接反推 profile**（进程拿不到 profile 名）、歧义即拒绝、
  严格整行匹配、先备份再写、已是目标状态不写空 diff、只允许切换 profile 自己声明的条目。

### Added · P1

- **`/diff` 左右对照审阅**。feed 里的统一 diff 适合顺序阅读，不适合审阅。现在在新标签页开
  两个 `diff` 窗口（行匹配/行内高亮/同步滚动都是 nvim 自己的），打开即跳到第一处改动。
  数据用**工具结果到达时捕获的两侧内容**，而非重读文件 —— 重读显示的是"现在的样子"，
  不是"这一回合改了什么"。
- **`/mcp` 如实呈现资源类工具**。核实结论：0.1.7 的 MCP 资源支持**不是** UI 可查询的服务面，
  而是三个共享工具（`list_mcp_resources` / `list_mcp_resource_templates` /
  `read_mcp_resource`）由 `mcpResources` 注册给 **agent 调用**（`McpResourceRuntime` 只对
  连接插件暴露 `register()`）。故不造"看起来能用、实际列空"的命令，只如实告知能力存在。

### Changed · 宿主锚点前移

- **peer 锚点 0.1.7-rc.1 → 0.1.7-rc.2**（peer 3 个 + devDependencies 15 个 + lock 同步）。
  peers 本身在 rc1→rc2 之间**逐字节相同**，所以这是纯粹的锚点前移。

### 适配结论：rc1 → rc2 **无破坏性变更**（代码零改动）

双版本 tarball diff 取证（逐包比对 `lib/types` 与 `peerDependencies`）：

| 包 | 差异 | 性质 |
|---|---|---|
| `dsh-agent` | 类型面**完全一致**（0 个文件不同） | — |
| `dsh-llm` | 新增 `ACCOUNT_QUOTA_EXCEEDED_CODE`、`projectToolUpdates`、`ToolUpdate` /
  `ToolHistory` / `ProjectedToolUpdates`；`LlmResolvedModelInfo` 增可选 `toolUpdate` | **纯增量** |
| `dsh-tools` | 审批决策增可选 `displayReason`（本地化提示文案） | **纯增量** |

无移除、无签名变更，故本插件**代码零改动**即可适配。类型面已用 **rc.2 的真实 `.d.ts`
跑过 `tsc`**（并核对 rc2 独有符号确实在场，确保验的不是旧类型 —— 只改 `package.json`
而 `node_modules` 仍是 rc.1 时，`tsc` 验的是旧类型，这是"自以为适配了"的经典陷阱）。

### 注意：rc.2 会跳过锚在 rc.1 的插件

真机实测：升级宿主到 rc.2 后，profile 里 8 个插件被**整个跳过**：

```
dsh: skipping profile bundle "dsh-memory": Error: Plugin dsh-memory@0.2.0 is
    incompatible with dsh 0.1.7-rc.2: peerDependencies {…}
```

（`dsh-memory` · `dsh-audit-trail` · `dsh-evidence-gate` · `dsh-orchestrator` ·
`dsh-quality-gate` · `dsh-role-guard` · `dsh-spec-gate` · `dsh-test-design-gate`）

这是 **peer 精确锚点 + rc.2 的兼容性检查**共同作用的结果，**不是本插件的缺陷** ——
每个锚在 rc.1 的插件都要各自前移锚点。排查：抓启动 stderr 看 `skipping profile bundle`。

### 修复

- **命令目录刷新路径漏传 `args`**，导致启动后参数补全静默失效。同一份目录被映射了两次
  （`commandCatalog()` 与 `refreshCommandCatalog()`），刷新那次漏了 `args` 并**覆盖**掉
  正确的那份。已**收敛为单一 `catalogEntries()`** —— 从结构上消除漂移，并加守门断言
  （映射表达式只允许出现 1 次，变异验证：改回丢 `args` 即精确失败）。
- 顺带修掉三处测试自身的错：`matchAll` 产出的是**数组**（无 `.group()`）；`byValue` 只能在
  `oneof` 分支访问（改用类型收窄而非强转）；对称性守门初版写成恒真断言。

### 验证

真机 e2e（真实 PTY，宿主 rc.2）：`did not activate` = **0**、无失败条目、TUI 正常启动、
`SessionFormatError` = **0**；门禁 check（含 arch-check / app-ops-check）/ smoke /
i18n 全绿。多处改动做了**变异验证**（移除被测逻辑后断言是否真会失败），并如实标注了
两处"变异后仍通过"的结论 —— `windo diffthis` 本身已设置 `scrollbind`（故显式设置是冗余的，
非承重结构）；空分支终止靠索引越界也能达成（显式判定是自解释而非唯一防线）。

覆盖提交：
[`2e0e729`](https://github.com/kovey/dsh-nvim-tui/commit/2e0e729) ·
[`53058fa`](https://github.com/kovey/dsh-nvim-tui/commit/53058fa) ·
[`2c012c9`](https://github.com/kovey/dsh-nvim-tui/commit/2c012c9) ·
[`62a76e7`](https://github.com/kovey/dsh-nvim-tui/commit/62a76e7) ·
[`0d47de2`](https://github.com/kovey/dsh-nvim-tui/commit/0d47de2) ·
[`9231bb9`](https://github.com/kovey/dsh-nvim-tui/commit/9231bb9) ·
[`addea21`](https://github.com/kovey/dsh-nvim-tui/commit/addea21) ·
[`c32789a`](https://github.com/kovey/dsh-nvim-tui/commit/c32789a) ·
[`8d3e623`](https://github.com/kovey/dsh-nvim-tui/commit/8d3e623) ·
[`cfeb1e1`](https://github.com/kovey/dsh-nvim-tui/commit/cfeb1e1)

## [v0.4.7（2026-09-24）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.4.7)

覆盖提交：
[`e4c7a79`](https://github.com/kovey/dsh-nvim-tui/commit/e4c7a79) ·
[`eb3e545`](https://github.com/kovey/dsh-nvim-tui/commit/eb3e545) ·
[`299595e`](https://github.com/kovey/dsh-nvim-tui/commit/299595e) ·
[`eacfad7`](https://github.com/kovey/dsh-nvim-tui/commit/eacfad7) ·
[`0427219`](https://github.com/kovey/dsh-nvim-tui/commit/0427219) ·
[`73e1af5`](https://github.com/kovey/dsh-nvim-tui/commit/73e1af5)

> **版本说明**：适配 **dsh 0.1.7-rc.1**。这是**跨宿主版本**升级，**不是零破坏** ——
> 插件与宿主必须一起动。0.1.7 的 peer 由区间改为**精确版本**，因此不能再跨 rc
> 混用。若你暂时不想动宿主，**请留在 v0.4.6**。升级前务必读 [UPGRADE.md](UPGRADE.md)。

### 1. `source.kind` 的 `'plugin'` 被官方移除（真破坏性变更）

`MessageSourceMap` 在 0.1.7 删掉了共享的 catch-all `plugin` kind，官方注释写明
*each producer declares its own `kind` in its own module; there is no shared
catch-all `plugin` kind*；`ContextFormed` 也把未声明形态收窄为 `form?: never`。

本插件的 todo-guard 注入消息是唯一使用点，按官方范例（`dsh-tools` 的
`tool-registry`）改为 module augmentation 自建 kind：

```ts
declare module '@deepseek-ai/dsh-llm' {
  interface MessageSourceMap {
    'nvim-tui-todo-guard': { kind: 'nvim-tui-todo-guard' } & ContextFormed
  }
}
```

交叉 `ContextFormed` 是必需的 —— 否则丢掉 `form: 'notice'` + `summary`，而渲染层
（`feed.ts`）正是靠这对字段把注入内容折叠成一行 dim notice，而不是伪装成用户输入。
渲染侧对 kind 做**正向**判断（`!== 'user'`），天然兼容未知 kind，故无需改动。

### 2. PTC 服务改名：`code-runtime` → `ptc-runtime`

`dsh-code-runtime*` 止于 0.1.5-rc.3，0.1.7 换成 `dsh-ptc-runtime`
（服务名 `ctx.codeRuntime` → `ctx.ptcRuntime`）。服务清单与 `host()` 条目**双列两代**，
使 0.1.5 与 0.1.7 宿主都能正确报告 `/deps` 状态。

### 3. peer 锚点精确化

0.1.7 的 peer 声明是精确版本（`"@deepseek-ai/dsh-agent": "0.1.7-rc.1"`，无 `^`），
故 `^0.1.5-rc.2` 全部改为 `0.1.7-rc.1`；devDependencies 补齐 0.1.7 新增的 peer 集
（`dsh-workspace` / `dsh-sandbox(-policy)` / `dsh-ptc-runtime` / `dsh-scope` /
`dsh-session(-projection)` / `dsh-system-prompt` / `dsh-typert-protocol` /
`dsh-invariants` / `dsh-util-values` / `dsh-user-approval` / `cordis ~4.0.4`）。
这些包互相 peer 依赖同一精确版本，本地装需 `--legacy-peer-deps`（运行时由宿主提供）。

### 4. startup 警告不再画到输入框（宿主 stderr 接管）

**现象**：`dsh: warning: 1 entry did not activate` 出现在**输入框那一行**，把光标顶到
状态栏上，打乱输入区布局。

**根因（fd 级实测）**：`dsh` 进程自己持有终端（`fd0/1/2 → /dev/ttysNNN`），而插件跑在
它 spawn 的 `nvim --embed` 里（fd 全是 unix socket）。宿主用 `process.stderr.write`
写激活诊断，裸字节直接落到我们正在画的终端上 —— 转录显示它**紧接状态栏文字之后、
无任何光标定位序列**。这些字节**不在任何 buffer 里**（实测三个 buffer 全部 0 命中），
只在终端字节层。

**修复**：插件在**模块顶层**接管 `process.stderr.write`（警告来自 dsh 重写
`cordis.yml` 触发的 reload，发生在插件模块求值之后，故顶层足够早），把宿主输出**缓冲**
而非写终端；`boot-complete` 及 1.5/4/8/15s 各 drain 一次，**回放进聊天区**。
drain **不释放 writer**（释放再重装会开出竞态窗口，实测 3 次漏 2 次）；状态挂在
`globalThis` 上以**跨模块重载存活**（reload 会重新求值插件模块）。回放前剥离
CSI/OSC/C0/DEL 并把 `\r` 归一为 `\n`（宿主会把 spinner 更新与真实行混在一起）。

**诊断不丢**：完整文本进聊天区；`DSH_NVIM_TUI_HOST_STDERR=raw` 可关闭接管。

**验证（真实 PTY）**：宿主 stderr 重定向到文件后为 **0 字节**（100% 被捕获），转录里
只剩干净的聊天区文本。

> 本版开发过程中还提交过两次方向错误的尝试（启动时清屏、以及 release+re-arm 版接管），
> 均已由 `0427219` 撤销；此处保留说明以便追溯，不再出现在发布物中。

### 5. 未做的适配（有意）

0.1.7 的新功能 —— MCP 资源发现与 URI 模板、headless `--json`、插件管理页、
侧边栏文档预览等 —— **绝大多数是宿主/Web 侧实现**。TUI 通过既有服务面
（如 `tools.schemas()`，签名未变）自然获得，不需要 TUI 侧改动。

### 6. 验证

- 类型面：`tsc --noEmit` 0 错（对着真实 0.1.7-rc.1 类型面）；
  `check`（含 arch-check / app-ops-check）/ `smoke` / `i18n` 全绿。
- **真机 e2e**：隔离 `DSH_HOME` 内装 0.1.7-rc.1 宿主 + link 本插件，headless 跑通
  （`EXIT=0`、dump 正常、版本横幅 / history replay / turn 开合 / 状态栏渲染均正确）。
- 配套经验：隔离装 0.1.7 宿主时 `npm i -g --legacy-peer-deps` 不解析 peer，需按启动
  日志里的 `Cannot find package` 逐个把缺失 peer 解到嵌套解析点（本次 17 个），
  迭代到 `EXIT=0`。

## [v0.4.6（2026-09-21）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.4.6)

覆盖提交：
[`d8c2759`](https://github.com/kovey/dsh-nvim-tui/commit/d8c2759)

> **版本说明**：本版是 **v0.4.5 的发布物修正**。v0.4.5 的 git/npm 包里残留了一个已
> 删除功能的编译产物（`lib/commands/commands/bell.js`），本版清除并加了门禁防止
> 再发生。**功能上无差异**；若你已装 v0.4.5 可不必升级（残留文件无人引用，不影响
> 运行），但**新装请用本版**。零破坏。

### 问题：孤儿构建产物被一起发布

`lib/` 在本仓库**既提交进 git、又随 `package.json` 的 `files` 发布**，而
**tsc 不会清理已删源文件留下的产物**。v0.4.5 删掉 `src/commands/commands/bell.ts`
之后：

```
lib/commands/commands/bell.js     <- 仍存在
lib/commands/commands/bell.d.ts   <- 仍存在
```

于是这两个文件被 commit 进仓库、并被打进 v0.4.5 的发布包 —— 这是在本版发布后
**验证真实发布物**时才发现的（只跑本地构建永远看不到）。无功能影响（无人引用），
但属于「已移除的功能仍出现在发布物里」，会误导读者。

### 修复

- 删除 `lib/commands/commands/bell.{js,d.ts}`；全库复扫确认再无其他孤儿。
- **在 `check-arch` 新增第 9 条规则**：`lib/` 下每个 `.js` / `.d.ts`
  都必须有对应的 `src/**/*.ts`，否则门禁失败（提示需 clean build）。把「产物不得
  残留孤儿」变成门禁条件，而不是靠人记得清理。
  **变异验证**：造一个 `lib/commands/commands/zzz-orphan.js` 后门禁精确报错，
  删除后通过。

### 经验

本地 `check` / `smoke` / `i18n` 全绿**并不能**证明发布物干净 —— 它们检查的是
工作区，而发布物是 `files` 白名单打包的结果。**验证发布物必须从远端真实安装一次
再看包内容。**

## [v0.4.5（2026-09-21）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.4.5)

覆盖提交：
[`afd49df`](https://github.com/kovey/dsh-nvim-tui/commit/afd49df)

> **版本说明**：本版相对 v0.4.4 共 1 个提交。**移除了一项功能**（响铃 / 终端通知），
> 并修好一条架构门禁的两处盲区。**零破坏**：不需要动宿主、不需要改
> `cordis.patch.yml`。若你用过 `/bell`，该命令已不存在（见下）。

### 1. 移除：响铃与终端通知（`/bell` 命令一并删除）

**它从未真正可用。** 活体实例取证：插件所在的 nvim 以 `--embed` 启动，其
`fd 0/1/2` 全部是 nvim↔宿主之间的 unix socket，`vim.uv.guess_handle(1)` 报
**`"pipe"` 而非 `"tty"`**。因此：

- `vim.api.nvim_out_write` 是 UI 消息（`msg_puts`），不写 fd；
- `io.stdout:write` 写进的是 **RPC socket**，不是终端。

**v0.4.2 的真实后果**：转义序列进入 RPC 通道并被透传到终端 → iTerm 解析到
`\033]…` / `\a` 后**显示被摧毁**（表现为「TUI 窗口没了」，但**进程并没有死**），
迟到的设备属性应答（如 `64;1;2;4;6;17;18;21;22c`）因无人读取而滞留，被当作键盘
输入回显成乱码。v0.4.4 的 TTY 守卫只覆盖了**非 TTY** 场景（那是我当时的复现环境），
而 `--embed` 下 stdout 是 socket —— 本就不是 tty，守卫挡不住这条路径。

**既然从 Lua 侧没有任何通道能到达终端，本版整体移除**而不是继续打补丁：

- Lua：`raw` / `stdout_is_tty` / `R.bell` / `R.notify` / `R.notify_capability`，
  以及 `init.lua` 的 `M.bell` 导出；
- Node：回合结束与审批两处调用点、`/bell` 命令文件、`bellOn` 字段与初值、
  nlcmd 自然语言路由（连同随之无用的 `MAP_ONOFF`）、`cmd_menu` 与命令表条目、
  `/doctor` 的能力探测行；
- i18n：6 个专属键；smoke：OSC 载荷/能力断言 → 改为**断言该功能已移除**。

命令总数因此从 47 降为 46。**若将来要恢复此功能，必须由持有 tty 的进程发射**，
而不是从插件所在的 nvim。

### 2. 修复：`check-arch` 规则 3c 的两处盲区

历史审计 F11 记过「`bell.ts` / `image.ts` 绕过域操作直写 agent slice，3c 看不见」。
删掉 `bell.ts` 只是少一个实例，**机制没修**。实测定位到两处独立缺陷：

1. **只遍历 `STATE_OWNERS` 列出的文件** —— 未列出的文件（例如整个
   `src/commands/commands/`）**从不被检查**。守卫看不到的东西永远不会报错，
   于是长期静默全绿。
   修法：遍历 `src` 下全部 TS 文件，**未列入者按「零可写域」**处理（归属仍然
   显式声明，只把「发现过程」改为全量）。
2. **正则只匹配 `app.slices.X.f =`** —— `W(app.slices.X).f =`（括号后赋值）
   匹配不到。
   修法：正则同时覆盖 `W()` 视图写法。

修好后**立即暴露出 7 处此前静默的跨域写**（`commands/core.ts` 5 处、
`commands/commands/image.ts` 1 处、`subagents/commands/subagents.ts` 1 处、
`sessions/services.ts` 1 处）。它们属于**合法但未登记**的归属，按仓库既有模式
（`src/commands/index.ts` 早有同类条目）显式登记，使归属表成为唯一事实来源。

**变异验证**：撤销 `image.ts` 的登记后，守卫精确报出
`src/commands/commands/image.ts:20 cross-domain state write app.slices.agent.pendingImages`
—— 这一行此前完全不可见。

### 3. 验证

- `check`（含 arch-check / app-ops-check）、`smoke`、`i18n`（死键 0 · 未翻译 0）全绿。
- 源码守门：断言 `rpc.lua` 不再出现 `io.stdout:write`，且 `R.bell`/`R.notify`/
  `R.notify_capability` 的类型为 `nil`；注入违规后断言确实失败（变异验证通过）。

## [v0.4.4（2026-09-21）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.4.4)

覆盖提交：
[`783898b`](https://github.com/kovey/dsh-nvim-tui/commit/783898b)

> **版本说明**：本版相对 v0.4.3 共 1 个提交，**修一个崩溃级回归**。
> **v0.4.2 与 v0.4.3 的终端通知会污染输入流并导致会话异常退出 —— 请尽快升级。**
> 零破坏：不需要动宿主、不需要改 `cordis.patch.yml`。

### ⚠️ 崩溃回归：非 TTY 环境下泄漏转义序列（v0.4.2 引入，本版修复）

**症状**：`dsh --profile <p>` 会话运行一会儿后异常退出、多个会话相继崩；终端里出现
类似 `64;1;2;4;6;17;18;21;22c` 的乱码。

**根因**：v0.4.2 新增的终端通知（OSC 9 / 777）在写入前**未检查 stdout 是否为终端**，
在非 TTY（管道 / headless / 重定向）场景把转义序列直接写进了输出流。实测泄漏字节：

```
\a \033 ] 9 ; 回合完成: 回复 OK \a      ← BEL + OSC 9 + 正文 + BEL
```

连锁后果有两层，第二层才是致命的：

1. OSC 作为**可见乱码**出现在终端里；
2. 终端对序列中类 `CSI c` 的字节回了**设备属性（DA）应答**，而该应答**没有读取方**,
   滞留的字节进入输入流 → 污染 nvim 的 RPC 流。日志中的
   `nvim_buf_set_lines: 'replacement string' item contains newlines` 与
   `write EPIPE` 崩溃即由此而来。因为挂在**回合结束/定时器**上，所以表现为
   「跑一会儿就崩」。

**为什么错误日志没能定位它**：这条路径在字节层就被打断，`uncaughtException` 的
上下文不足以写出可用的栈 —— 真正有用的线索是**终端里出现的那串 DA 应答**。

### 修复

- 新增 `stdout_is_tty()`（`vim.uv.guess_handle(1) == 'tty'`），**两侧保守**：
  探测失败即返回 false（宁可静默，也不把转义写进管道）；非 `tty` 一律拒绝发射。
- `raw()` 与 `notify_capability()` 均加此守卫 —— 后者在非 TTY 下直接报告
  「不支持」，而不是返回一个根本发不出去的形式。
- 为 `notify_capability(assume_tty)` 增加**测试缝**：headless 测试环境下仍可验证
  「iTerm.app → `osc9`」这类终端映射，同时不削弱生产路径的守卫。

### 验证

- 隔离环境对照实测（同一 headless 场景，修复前 / 后）：输出 **29 字节 → 0 字节**，
  OSC 出现次数 **1 → 0**，BEL **2 → 0**；且进程正常退出并生成 dump（排除「因没启动
  才没有泄漏」的可能）。
- smoke 断言改为**期望拒绝**：非 TTY 下 `notify`/`bell` 均返回 false。另修正一条更早
  的断言（原 `bell() == true`）—— 它把「调用没抛错」当作「能响」，正是这次泄漏能长期
  瞒过测试的原因。
- `check`（含 arch-check / app-ops-check）、`smoke`、`i18n` 全绿。

### 升级提示

若你的 profile 以 `github:kovey/dsh-nvim-tui`（无 ref）或 `#v0.4.2` / `#v0.4.3`
声明依赖，请立即换到 v0.4.4（git 依赖用 `add` 带新 ref，见 [UPGRADE.md](UPGRADE.md)）：

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.4.4"
```

## [v0.4.3（2026-09-16）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.4.3)

覆盖提交：
[`411ecd8`](https://github.com/kovey/dsh-nvim-tui/commit/411ecd8)

> **版本说明**：本版相对 v0.4.2 共 1 个提交，一项新能力 + 一处**会静默失效的文档
> 错误**更正。**零破坏**：不需要动宿主、不需要改 `cordis.patch.yml`。升级前请先读
> [UPGRADE.md](UPGRADE.md) —— **本版更正了 git/tag 依赖的升级方式**。

### 1. 新能力：`/plugin update`

此前 `/plugin` 只有 `install` / `remove` / `list`，**没有更新** —— 而目录外插件
（正是 `/plugin` 存在的理由）在 TUI 里没有任何更新入口（`/market` 只覆盖目录内
插件）。安装的对称操作补齐：

- `/plugin update <spec>`：npm 依赖走 `pnpm update`；`--latest` 透传（跨大版本）。
- `/plugin update <owner/repo#vX.Y.Z>`：**git/tag 依赖必须带新 ref**（见下），
  路由到 `add` 而非 `update`。
- `upgrade` 作为别名；`--latest` 可置于 spec 前后；只有 flag 而无包名时给出缺包名
  提示（不把 flag 当作包名）。

### 2. 更正：`update --latest` **推不动** git 依赖（本版最重要的修复）

本文档此前 9 处写着「git 依赖必须带 `--latest`」。**实测证明这是错的**
（隔离 DSH_HOME + 一次性 profile 真机验证）：

| 做法 | 结果 |
|---|---|
| `update`（无 flag） | 停在原 tag |
| `update --latest` | **也停在原 tag** |
| `add "owner/repo#vX.Y.Z"` | **推进成功**（manifest ref 变为 `#vX.Y.Z`） |

根因：`dsh plugin` 是 pnpm 的包装，而 `--latest` 只重写 **npm semver 范围**，
从不改写 **git ref**（`github:…#tag` 是 ref 不是 range）。

**危害是最高的一类**：`update --latest` 会**成功退出（exit 0）却什么都不改**，
用户以为已经升级。已全文更正（UPGRADE.md 6 处 + README.md 3 处 + 文首新增实测
澄清），TUI 内改用 `/plugin update <owner/repo#ref>`。

### 3. `/market update-all` 的可发现性与诚实性

- 该入口此前**零帮助、零补全暴露**，只能靠记得字符串；已在 `/plugin` 的 usage 中
  点明它存在。
- 它跑的是不带 `--latest` 的 `pnpm update`，**同样推不动 git 依赖** —— 因此完成后
  会**点名哪些 git/tag 依赖未被推进**，不再让人误以为「全部已更新」。

### 4. 验证

- smoke 扩展 `/plugin` 参数解析：`update`/`upgrade` 两词、`--latest` 两种位置、
  仅有 flag 的缺包名分支、`upgrade-all` 仍回落 usage；新增 `gitSpecRef` 断言
  （含 `owner/repo#ref` 简写 —— pnpm 会将其规范化为 `github:`，实现漏掉简写时
  断言当场失败）。
- 真机端到端：隔离 profile 中 v0.4.1 → `add #v0.4.2` → 0.4.2。
- `check`（含 arch-check / app-ops-check）、`smoke`、`i18n`（死键 0 · 未翻译 0）全绿。

## [v0.4.2（2026-09-16）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.4.2)

覆盖提交：
[`faccda9`](https://github.com/kovey/dsh-nvim-tui/commit/faccda9) ·
[`7d89e08`](https://github.com/kovey/dsh-nvim-tui/commit/7d89e08) ·
[`3e2dbc4`](https://github.com/kovey/dsh-nvim-tui/commit/3e2dbc4) ·
[`e625364`](https://github.com/kovey/dsh-nvim-tui/commit/e625364) ·
[`32412d8`](https://github.com/kovey/dsh-nvim-tui/commit/32412d8) ·
[`e559f61`](https://github.com/kovey/dsh-nvim-tui/commit/e559f61) ·
[`527d056`](https://github.com/kovey/dsh-nvim-tui/commit/527d056) ·
[`419ffa5`](https://github.com/kovey/dsh-nvim-tui/commit/419ffa5) ·
[`060b7a4`](https://github.com/kovey/dsh-nvim-tui/commit/060b7a4) ·
[`0411c71`](https://github.com/kovey/dsh-nvim-tui/commit/0411c71) ·
[`82718fd`](https://github.com/kovey/dsh-nvim-tui/commit/82718fd) ·
[`df7b539`](https://github.com/kovey/dsh-nvim-tui/commit/df7b539) ·
[`daf145a`](https://github.com/kovey/dsh-nvim-tui/commit/daf145a)

> **版本说明**：本版相对 v0.4.1 共 13 个提交，5 项新能力、2 处修复、1 项动效重做。
> **零破坏**：不需要动宿主、不需要改 `cordis.patch.yml`。升级前请先读
> [UPGRADE.md](UPGRADE.md)。

### 1. 鲸鱼重做：官方 logo 矢量派生 + 宽度分档 + 动效

原先的鲸鱼是**手绘** 16×24 像素网格（注释记明移植自另一个 TUI），是对官方 mark
的人工近似。本版改为从**官方矢量路径派生**（`FishLogo.tsx` 的 `FISH_LOGO_PATH`，
单条闭合三次贝塞尔剪影，viewBox 23.16×17.04）：形状随尺寸重新光栅化，任何分辨率
都不会跑偏。自检口径为**路径包围盒必须与官方 viewBox 完全一致**。

- 新增离线光栅化器 `scripts/whale-gen.ts`（贝塞尔扁平化 → 非零环绕扫描 → 子像素
  覆盖率 → 半块编码 → 去噪），可 `--emit` 重新生成常量模块，也可直接跑出终端预览。
- 按窗口宽度分 **24 / 32 / 48** 列三档，取最宽可容档位。
- 动效（TUI 专属）：呼吸浮动 + 喷气气泡，4 帧无缝循环，按所选档位的真实分辨率执行。
- 顺带修掉旧动效的真缺陷：原实现用 `g[y] = g[y-1]` 在同数组内赋值，会把每行复制成
  上一行（形状被剪切）；改为像素位图上的刚性整体位移，并加质量守恒断言。
- 官方 mark 是单色剪影，故只用 `DshTuiWhaleBB` / `B-` / `-B` 三个既有分组，
  **highlight.lua 无需新增**。

### 2. 待办清单闭环：实时更新 → 落盘 → 清槽

用户反馈「任务全部完成、会话已 idle，但待办面板只完成一项」。核实后确认 feed 的
生命周期本就正确，缺口在**守卫**：它只挂在 `agent/pre-step`，提醒预算每回合 3 次，
用尽后模型收尾时没有任何机制再拦一次（宿主在 `agent/turn-stopping` 之后无新步骤即
`break`），于是最后一次 `todo_write` 永不发生，落盘与清槽都不发生。

- 新增 `agent/turn-stopping` 收尾闸：仍有未完成项时 `steer` 一次，让清单走完。
  **每回合限一次**且有合法退出（可标完成、也可明确取消/移除），避免「某项本就不该
  做」时锁死会话；`signal.aborted` 一律不拦。
- 顺带修掉**徽标陈旧**：`session-events` 先 fold 再 `feed.applyEvent`，而徽标按
  「已落盘过滤」计数 —— 最后一次写入时三项都还没落盘，徽标算出 `3✓` 后**永不重算**
  （面板已清、无后续 `todo/write`）。新增幂等 `refreshTodoBadge`，在 feed 处理完后
  再算一次，徽标随面板一起消失。
- smoke 9g4b 补**注册面**断言（此前零覆盖，缺口正是从这里溜进来的）。

### 3. 审批历史（按会话落盘，重启后仍在）

- `/approvals`：本会话的批准/拒绝记录，✓/✗ + 时间 + 工具名 + 原因，最新在前。
- **按会话落盘** `<DSH_HOME>/approvals/<sessionId>.jsonl`，紧凑 JSON 一行一条
  （美化多行会破坏 JSONL 逐行语义）。作用域是**单会话**：`/approvals` 回答的是
  「这次对话放行了什么」，混入别的会话会误导。
- 惰性重载：读写两条路径都调 `ensureApprovalHistory`，新会话的第一次读或第一次写
  谁先到谁负责加载，靠标记使其后为 no-op —— 会话切换无需单独 hook。
- 落盘用**请求自带的 sessionId**（非 activeId）：后台/子代理可在别的会话处于前台时
  发起审批，那条决定属于发起的会话。
- 有界（内存 50 / 磁盘超 500 压实）、容错（半行跳过而非整体抛错）、落盘包 try/catch
  （它跑在 settle 路径上，抛异常会把宿主卡在一个其实已经做出的决定上）。

### 4. 会话日志健康检查与故障指引

真实事故：某会话带 `invalid persisted inbox splice` 故障，其每次投影都抛，而
`/sessions` 只报错 —— 用户无法判断「日志完好、单条信封坏了」还是「这个会话废了」。
取证结论：日志本身**完整可解压**，坏的是信封。本版把它分开并点名：

- `/doctor` 增加「会话与终端诊断」浮窗：扫描数、不可读清单、**曾故障清单**
  （依据 host 留下的 `.corrupt-backup`，这是"曾经出过事"的唯一磁盘证据），以及
  故障时的可执行出路（`/fork` 派生、`/export` 导出可读部分）。
- 可读性由**实际解压**判定而非查魔数 —— 实测撕裂写入会保留有效魔数，解压则返回空，
  故落成 `empty` 而非 `unreadable`（这正是「只查魔数会误判为正常」的原因）。

### 5. 从转录行跳转到文件（`<C-w>f` / `gF`）

读到改动卡（`✎ 修改 README.md`）或工具卡（`🔧 read … src/feed/feed.ts`）时可直接打开
该文件。转录本就是真 buffer，缺的只是把它自己的行形态解析出来：

- 源码解析路径 + `:LINE` / `:LINE:COL` 定位，相对路径按「会话 cwd → 原样 → 编辑器
  cwd」依次探测首个真实存在的文件，开新标签（TUI 布局不动）。
- 拒绝用户回显/注入上下文/turn 规则等 chrome 行、裸网址、`..` 越界路径。
- 已知边界（有意）：`✓` 开头行按 chrome 跳过 —— 那是待办清单的行形态，代价是
  `✓` 开头的成功工具卡不可跳。宁可少一个入口，也不要把「关于任务的行」当成
  「关于文件的行」。

### 6. 修复

- **响铃与通知的发射通道**（源码层面已改对，见下方「已知问题」）：原 `R.bell()` 用
  `vim.api.nvim_out_write`，该 API 把文本作为 **UI 消息**（`msg_puts`）派发，不写 fd，
  **因此响铃自写下起就是无声的**。改为 `io.stdout:write` + flush。
- **审批点缺通知**：`/bell` 有两个调用点（回合结束、审批请求），通知最初只接了前者。
  审批恰恰最需要提醒（它阻塞整个回合直到被回答），已对齐。

### 7. 验证与门禁

- 新增/改写 smoke 断言：鲸鱼的派生不变量（分组仅剪影三色、span 有序不重叠、相邻帧
  互异、位移帧质量守恒）、守卫注册面、审批历史（含**变异验证**：把修复改回 no-op
  确认断言真会失败）、会话健康（三种真实形态：正常 / 有 `.corrupt-backup` / 撕裂写入）、
  跳转解析 12 条边界。
- `check`（含 arch-check / app-ops-check）、`smoke`、`i18n`（死键 0 · 未翻译 0）全绿。

### 已知问题

- **终端级完成通知（OSC 9 / 777）在本机实测无效**。能力探测正确
  （iTerm.app → `osc9`），但字节到不了终端：插件所在的 nvim 由 `--embed` 启动，
  其 fd 1 是与宿主通信的**管道**，而 `io.stdout:write` 写进该管道。代码已改为
  `io.stdout:write`（相对 `nvim_out_write` 是正确方向），但**仍未接通** ——
  修法需由持有 tty 的进程（宿主/渲染侧）发射。已在 `rpc.lua` 标注
  `NOT WORKING — UNRESOLVED` 并记录已核实事实，避免重复试错。
- 本版**不含**终端内嵌图片渲染与「重试/编辑已发消息」：前者终端差异大，后者受限于
  宿主 `dsh-session` 无 `truncate`、且 `assistant/message` 的 provenance 校验使
  「改写历史」在该日志模型下不可行（已与用户确认不做）。

## [v0.4.1（2026-09-11）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.4.1)

覆盖提交：
[`017f3f2`](https://github.com/kovey/dsh-nvim-tui/commit/017f3f2) ·
[`a46e8f0`](https://github.com/kovey/dsh-nvim-tui/commit/a46e8f0) ·
[`7b2afdd`](https://github.com/kovey/dsh-nvim-tui/commit/7b2afdd) ·
[`30daefd`](https://github.com/kovey/dsh-nvim-tui/commit/30daefd) ·
[`84cd00f`](https://github.com/kovey/dsh-nvim-tui/commit/84cd00f) ·
[`a7cd3ba`](https://github.com/kovey/dsh-nvim-tui/commit/a7cd3ba)

> **版本说明**：本版相对 v0.4.0 共 6 个提交，一个宿主版本对齐、一个新命令、
> 两处修复（含各自的自查返工）。**零破坏**：不需要动宿主、不需要改
> `cordis.patch.yml`。升级前请先读 [UPGRADE.md](UPGRADE.md)。

### 1. dsh v0.1.5-rc.2 对齐（peer 锚点 `^0.1.5-rc.2`）

逐包核对 15 个 `@deepseek-ai` 发布包（212 个文件逐文件 sha256）：

- **结论：运行时代码与类型面零差异** —— 197 个文件逐字节相同，15 个仅
  `package.json` 版本号变动（忽略键序后内容等价，无依赖增删）。
- 官方侧印证：release notes 只列两项 **web UI** 优化（消息反馈弹窗确认、
  交付文件卡片排版与图标）；commit 区间仅 4 个提交，非 `package.json` 的
  改动全在 `apps/web/tests` 与 `packages/client/*`（Web 客户端 React 组件，
  不随 npm 包发布）。**因此本版无源码改动，只对齐锚点与文档。**
- **锚点区间仍接受 rc.1**：`^0.1.5-rc.2` 的下界是 rc.2、上界是 `<0.2.0`，
  故 rc.1 与 rc.2 宿主可互换使用。
- **纠正一处常见误解**：`0.1.5-rc.2` 是**预发布版（release candidate），
  不是稳定版** —— npm 的 `latest` dist-tag 仍停在 `0.1.0-rc.6`，rc.2 只挂在
  `next` 上。安装必须显式 `@next`（或写死版本号），否则会装到旧的 `latest`。
  README/UPGRADE 已补此警告。

### 2. 新特性：`/plugin` —— 市场目录之外的插件直装入口

`/market` 是目录驱动的，只能安装 awesome-dsh-plugin 目录里列出的插件；
小众/私有/自建插件搜不到就无从下手。`/plugin` 直接对接官方 `dsh plugin` CLI：

- `/plugin install <spec>`：`spec` 可为 npm 包名 / `owner/repo` / git URL /
  含空格的本地路径，CLI 认得的写法原样透传。
- `/plugin remove <spec>`、`/plugin list`（列出该 profile 已装插件）。
- 目标 profile 取**本进程实际启动的那个**（`runningProfileName` → 配置回退），
  绝不猜 `nvim-tui` —— 装到别的 profile 对当前进程等于没装。
- 失败只做**一次有界补救**（按 `classifyPnpmError` 分型：cache 类换全新 npm
  cache 重试，network/lockfile 类重试一次）；`remove` 不补救。
- **安全**：该命令**不在** `TUI_COMMAND_WHITELIST` 内，agent 侧 `tui_command`
  工具无法调用它（装任意包＝任意代码执行，与 `/market`、`/deps install`
  一致地留在用户手里）。`spec` 以 `-` 开头一律拒绝（会被 CLI 当成 flag）。

### 3. 修复：`/deps install` 全量跳过 / 提示误导

用户实机反馈：`/deps install` 逐条「跳过 X: 包 … 不在当前 dsh 安装中」→
「没有可写入的行」，一行都没写入，而包其实都在。定位到三层问题：

- **安装根探测缺项**：候选根只有「dsh 包目录的祖父 / 插件自身根」，
  而宿主插件真正位于 dsh 自带的 store（`<dshDir>/node_modules/@deepseek-ai/*`）
  与共享 store（`$DSH_HOME/profiles/node_modules`）—— 两者都不在候选里。
  补上后 11 个模板包全部命中。
- **候选根层级错误**：`dirname(dirname(dshDir))` 展开成
  `…/node_modules/node_modules/…`，结构性错误路径、永不命中。首轮修复
  只因新增的 store 候选恰好在场才「看起来修好」，**换成别的 `DSH_HOME`
  或 store 尚未建立的首次启动会再次全量跳过** —— 该层是自查阶段才发现的。
- **提示把定位失败说成包缺失**：新增 `installRootResolved()` 区分
  「无法定位 dsh 安装根（重启 dsh 后重试）」与「包确实不在安装中」，
  不再用一句「升级 dsh 后重试」把功能藏起来。

### 4. 修复：e2e 无凭证时假报 PASS（并修掉其反向缺陷）

`scripts/e2e.ts` 在完全没有模型回合发生时会报 `E2E PASS`，两个独立缺陷叠加：

- 「有 assistant 内容」的判定只看 turn 标记之后是否非空，而宿主注入的
  runtime-context 块与用户自己的 prompt 回显都在标记之后 → 检查恒真。
- 判错正则只有英文 `no API key`，中文宿主的「未检测到 API key」不匹配。

修复后**反例确实失败**（无 key → `FAIL: no assistant content`，exit 1），
有 key 时仍 PASS 且 dump 内确认模型真答。

> **自查返工**：首版修复为排除注入上下文而**一刀切丢弃所有以 `·` 开头的行**，
> 但模型输出是整块 push、不带 gutter，于是「以 `· ` 项目符号作答」的正常回合
> 会被整段误判为「无助手内容」而 FAIL —— 修假阳性时引入了假阴性。已改为
> 按块排除注入块。两个细节由真机 dump 逼出：注入块内部空行渲染成**裸 `·`**
> （尾随空格被 trim），只认 `· ` 会让块提前结束；定界符 `── turn ──` 是收尾
> `── turn end ──` 的**子串**，未锚整行的 `lastIndexOf` 会取到错误起点。

### 5. 工程：把高风险判定抽为纯函数 + 变异验证

上述两处缺陷能溜进来，根因是判定规则**内联在脚本里、零覆盖**，只能靠真机
跑歪才发现。本版做了结构性补救：

- 抽出 `scripts/e2e-judge.ts`（`judgeDump`/`turnBody`/`assistantText` 纯函数，
  自带 `node scripts/e2e-judge.ts` 自测），`e2e.ts` 改为调用它。
- `parsePluginArgs` 抽为纯函数，覆盖动词/别名/含空格 spec 透传/缺 spec/
  未知动词/leading-dash 拒绝。
- smoke 增三组断言：e2e 判定（真实渲染形态必须 PASS，回显/注入块/错误标记
  必须 FAIL）、`/plugin` 参数解析、安装根候选集（必须含 dsh 自带 store，
  且任何候选根展开后不得出现双 `node_modules`）。
- **变异验证**（确认断言不是空转）：把块排除改回「过滤所有 `·` 行」→
  smoke 报 `accepts: regression: pure bullet answer` 失败；改回只认 `· ` →
  报 `rejects: no-key with blank injected lines` 失败；移除 `dshDir` 候选 →
  报 `dsh package dir is an install-root candidate` 失败。
- `tsconfig.scripts` 开 `allowImportingTsExtensions`（`scripts/` 不产出，
  Node 直接以 `.ts` 运行，脚本间导入需写 `.ts`）。
- `.gitignore` 补验证用临时 harness 目录（`.probe-home/` 等）。

> **测试方法学**：`packageExists` 的 smoke 断言原先**自行注入**
> `DSH_NVIM_TUI_INSTALL_ROOT` —— 用被测逻辑的替身做验证，正是该缺陷长期
> 漏网的原因。现改为不做任何 env 注入、直连真实 store 断言。

### 验证

`npm run check`（tsc 双 tsconfig + 架构 + 78 域操作）· `npm run smoke`
（含上述三组新断言，SMOKE PASS）· `npm run i18n:report`（死键 0 / 未翻译 0）
全绿；真机 e2e 正反例双跑（无 key FAIL / 有 key PASS）；11 个模板包经 store
根全部命中，反向对照包仍 false。

## [v0.4.0（2026-09-10）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.4.0)

覆盖提交：
[`5ff1b28`](https://github.com/kovey/dsh-nvim-tui/commit/5ff1b28) ·
[`7e27a05`](https://github.com/kovey/dsh-nvim-tui/commit/7e27a05) ·
[`aff0b0d`](https://github.com/kovey/dsh-nvim-tui/commit/aff0b0d) ·
[`6ddae4d`](https://github.com/kovey/dsh-nvim-tui/commit/6ddae4d) ·
[`63bbb69`](https://github.com/kovey/dsh-nvim-tui/commit/63bbb69) ·
[`82770e5`](https://github.com/kovey/dsh-nvim-tui/commit/82770e5) ·
[`2bb6855`](https://github.com/kovey/dsh-nvim-tui/commit/2bb6855) ·
[`fc797d8`](https://github.com/kovey/dsh-nvim-tui/commit/fc797d8) ·
[`a14c7a7`](https://github.com/kovey/dsh-nvim-tui/commit/a14c7a7) ·
[`d530126`](https://github.com/kovey/dsh-nvim-tui/commit/d530126) ·
[`1a9d5fe`](https://github.com/kovey/dsh-nvim-tui/commit/1a9d5fe) ·
[`c350c24`](https://github.com/kovey/dsh-nvim-tui/commit/c350c24) ·
[`386dbdd`](https://github.com/kovey/dsh-nvim-tui/commit/386dbdd) ·
[`09a5829`](https://github.com/kovey/dsh-nvim-tui/commit/09a5829) ·
[`986ed41`](https://github.com/kovey/dsh-nvim-tui/commit/986ed41) ·
[`637f809`](https://github.com/kovey/dsh-nvim-tui/commit/637f809) ·
[`5438bc6`](https://github.com/kovey/dsh-nvim-tui/commit/5438bc6) ·
[`5271090`](https://github.com/kovey/dsh-nvim-tui/commit/5271090) ·
[`e82ee37`](https://github.com/kovey/dsh-nvim-tui/commit/e82ee37)

> **版本说明**：原计划的 `v0.3.5` 未单独打标签发布，其全部内容并入本版；
> 本版相对 v0.3.4 共 19 个提交，涵盖 0.1.5-rc.1 适配、两个新特性、
> 一次全代码库审计（9 批 91 项修复）与 TypeScript 严格性拉满。
> 升级前请先读 [UPGRADE.md](UPGRADE.md)。

### 1. dsh v0.1.5-rc.1 全面适配（peer 锚点 `^0.1.5-rc.1`）

逐包核对官方 release notes / session V3 迁移文档 / 22 个依赖包的类型面差异：

- **`ctx.sessions` 移除**：live 会话存储并入 `ctx.agents`（`agents.get/list`
  返回的 Agent 携带 `.session`）。TUI 注入面改为 `['agents','agentDefaultModel']`，
  自建 `liveSessions` 适配器；**双宿主兼容**（0.1.2-rc.1 仍可用）。
- **sessionPersistence 新 API**：`list()` 快照（`{header,revision,…}`）归一化；
  冷读改 `open(id,'read').read()` + `close()`；`supportsRawArtifacts` 缺失时
  清理路径降级为仅隐藏。
- **Session V3 日志**：surface replace 改 `startSeq/endSeq`；新增
  `system/message` 事件；恢复回放补齐 `session/title`（标题不再丢）。
- **subagents 续聊**：改走公开 `subagents.prompt(...)`（requestId + queue/steer），
  保留旧符号键路径兼容旧宿主。
- **识图**：候选优先 `deepseek-flash`（0.1.5 新默认，自带 image）+ `llm.listModels`
  目录扫描兜底；识图切换会丢弃模型不支持的 `reasoningEffort`
  （避免 `UNSUPPORTED_REASONING_EFFORT`）。
- **工程**：`devDependencies`/lockfile 对齐 0.1.5-rc.1，并**在 0.1.5 类型面上**
  跑通 `tsc` + 架构/域操作门禁 + smoke（compile-time 不再对着 0.1.2）。

### 2. 新特性：`/difficulty` 按任务难度自动选模型（M1-M4）

- M1 显式档位 `easy|medium|hard|auto|off` + runner config `difficultyRouting.tiers`
  （HMR 生效）；M2 规则定档（计划模式/活跃目标/工具失败数/关键词/长度）；
  M3 可选 LLM 分类器（便宜模型打分，**分类失败/超时回退规则**，不再误判为 medium）；
  M4 子代理模型闸门同步（官方 `subagent-model-selection`）。
- 发送前临时切换会话模型，回合结束自动切回全局默认；状态栏档位徽标 🟢/🟡/🔴；
  手动 `/model` 暂停路由（`/difficulty auto` 恢复），`agentDefaultModel` 不被污染。
- **排队消息不再中途改模型**：回合运行中到达的消息只"停放"估算，turn/end 恢复后
  再为排队回合切换（此前会静默改掉运行中回合的后续步骤模型）。
- 档位模型切换前经 `listModels` 目录校验 + effort 兼容校验；`medium` 档位配置可生效；
  `tiers.*.effort` 与当前相同 provider/model 的 effort 差异也能触发切换。

### 3. 新特性：待办清单纪律守卫（逐项更新硬约束）

- 每个 agent 作用域注入常驻 system-prompt 段落 + `agent/pre-step` 逐步提醒：
  某一步有工具调用却没写清单、且仍有未完成项时，向**下一次请求**注入具体未完成项
  清单（每回合上限 3 条）——把"逐项更新"从模型自觉变成代码层面的硬性要求。
- 关闭：`config.todoGuard: false` 或 `DSH_NVIM_TUI_TODO_GUARD=0`。
- 回归保护：smoke 新增"回合内流式输出中连续 `todo/write` 中间态即时渲染"断言。

### 4. 新特性：英文模式（i18n）完整覆盖 + `/locale` 双向

- 补齐全部英译并清理死键，`npm run i18n:report` 现为 **628 键 / 631 引用 /
  0 死键 / 0 未翻译**；新增「未走 `t()`/`tf()` 的中文字面量」指标
  （489 → 169，余量均为不应翻译项：`nlcmd` 意图匹配表、模型侧提示、RPC 名、配置键）。
- 新增 `tf(zh, {vars})`：`t()` 用在模板字符串上永远命中不了字典（传入的是已插值串），
  这类调用在 en 模式恒显中文——已全部改为占位符模板（每个插值独立占位符，求值顺序
  与原代码逐字一致）。
- `/locale zh|en` **双向**：`t()` 维护反向索引、命令目录在推送时翻译，
  zh→en→zh 往返一致。

### 5. 全代码库审计（[docs/REVIEW-2026-09.md](docs/REVIEW-2026-09.md)，9 批 91 项）

14 个单元在 `deepseek-v4-flash` 上并行审计（157 条发现）+ 对抗性复核，随后分 9 批修复。
高危要点：

- **渲染管线阻断**：多行字符串（workflow 阶段/错误详情/卡片文案来自宿主与模型）
  会让 `nvim_buf_set_lines` 整体失败（E5108）→ 末行统一折叠；`toolActivity` 在
  turn/end 不清导致 500ms 自续 flush 死循环 + 幽灵"运行中"行 → 清理。
- **启动/退出安全**：入站监听提前到 `attach` 之前（此前 `User DshTuiAttach` 里的
  `rpcrequest` 无应答 → Lua 侧阻塞在 attach 内**双向死锁**）；启动失败退出码不再为 0；
  `/restart` 在旧 nvim 未死时**取消重启**；退出预算覆盖 closeNvimWindow 最坏耗时
  （此前 2000ms 早于 2.5s 清理窗口，flush 被截断）。
- **会话生命周期**：resume 回放失败整体回滚（半挂载记录会让会话永远打不开）；
  `disposeLiveSession` 改"先 dispose 后 delete"（消除 `session already exists` 竞态）；
  `/sessions` 的「未分组」真正实现（此前是死行）。
- **`/deps install` 恒为空操作**（根因）：`packageExists` 只按 profile 根解析，而
  11 个宿主插件全在 **dsh 安装根**下 → 所有装配行被跳过。现已按 dsh 包目录解析
  （实测 11/11 命中）。
- **`/market` 自修复链**：候选源全失败时恢复原安装（不再留下"已卸载"却报"入口缺失"）；
  入口判定支持 `exports`-only 包；spec→包名精确派生；CLI 超时补 SIGKILL + `'close'`。
- **用户 patch 保护**：`readPatch` 仅在 `ENOENT` 视为空，其余读失败**中止写入**
  （此前会把整份 `cordis.patch.yml` 改写成空）；运行 profile 可解析时不再回退目录扫描
  （避免写进另一个 profile）。
- **子代理**：running 语义修正（宿主 `activity` 只是"驻留"）；冷读句柄 `try/finally`
  关闭；`/subagents` 实现"可取消"。
- **其它**：`@` 补全服务抛错时降级本地扫描 + 4s/30s 有界超时；`~` 展开修复
  （`/image`/`/attach`）；`splitImageDataUrls` 全局扫描（第二张粘贴图不再漏发）；
  推理面板自愈；卡片 mark 逐卡隔离；`/rewind` 重建不再重复累加用量；`/deps` pnpm
  版本探测修复；`estimateCost` 补齐 0.1.5 catalog（含 `deepseek-flash`）+ 族名回退；
  `/theme` 切回 `default` 真正重置；`/density` 即时重绘并持久化；workflow 运行表按
  会话隔离且限界；`/fb` 不再把列表失败当"无反馈"；`/memory` 递归列举。
- 完整报告（含 14 个单元的全部发现、复现探针与"判定不是问题"的清单）随仓库发布于
  [docs/audit-2026-09/](docs/audit-2026-09/)。

### 6. TypeScript 严格性（按标准拉满）

- 移除 `SessionRec` 尾随索引签名（字段拼错不再静默通过）。
- 启用 `noUncheckedIndexedAccess`、`noPropertyAccessFromIndexSignature`、
  `exactOptionalPropertyTypes`、`verbatimModuleSyntax`、`noImplicitOverride`、
  `noFallthroughCasesInSwitch`、`noImplicitReturns`、`allowUnreachableCode:false`，
  并修完全部暴露点（索引访问 71 / 动态属性 63 / 可选属性 36）。
- 宿主边界（`ModelSelection.reasoningEffort`）改**条件展开**，保证"缺省 ≠ 显式
  undefined"；`ApprovalRequest.signal` 改用标准 `AbortSignal`，审批/问答的 abort
  监听器在结算时摘除。

### 7. 其它修复

- `/market` 行距：★ 与星数间加空格、星块与名称间隔加大（宽字形字体下星星不再遮挡数字）。
- `/deps install` 一步到位：写入后等待热重载就绪，超时自动重启 dsh；配置一律写入
  **启动时的真实 profile**（loader include 条目解析，删除硬编码 `nvim-tui` 回退）。
- 鲸鱼动画补齐 6 个未定义高亮组（不再回落默认色并帧间闪烁）；空文件 diff 不再
  多出 `+ ` 行；步骤进度块不再被提升到正文之上；表格 `\|` 反转义。

## [v0.3.4（2026-09-09）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.3.4)

覆盖提交：
[`1f36ecd`](https://github.com/kovey/dsh-nvim-tui/commit/1f36ecd) ·
[`c3ff1b2`](https://github.com/kovey/dsh-nvim-tui/commit/c3ff1b2) ·
[`c1cdd58`](https://github.com/kovey/dsh-nvim-tui/commit/c1cdd58) ·
[`284c9fe`](https://github.com/kovey/dsh-nvim-tui/commit/284c9fe) ·
[`d065e7f`](https://github.com/kovey/dsh-nvim-tui/commit/d065e7f) ·
[`6e629ab`](https://github.com/kovey/dsh-nvim-tui/commit/6e629ab)

覆盖：docs/REVIEW-2025-09.md 全面代码审查报告的 TOP15 修复清单（7 🔴 / 33 🟠 精选）。

- **修正 v0.3.3 的失实声明**：「live 会话 LRU 软上限 16」实际从未生效——session.lua
  中 `SE.close_chat` 因结构损坏（`toggle_reasoning` 丢失 `end`，函数被嵌套定义）
  从未导出，且 runner 侧无任何调用者。本批修复 `session.lua` 结构并落地
  `close_chat` + rename 后台恢复会话的 dispose 调用链。
- **并发审批/提问队列修复**：`dsh-approval-decided` 在 `settleApproval` 后无条件
  `setApproval(null,null)` 抹掉刚晋升的排队审批（并发父+子代理第二个审批永久挂起）；
  questions 处理器绕过 `settleQuestions`/`advanceQuestions`（同族挂起）。均修复。
- **ext-api 公共面修复**：`tui.ready` 永不 resolve（`fireExtReady` 置 null 不调用，
  readyWaiters 无人 push）——官方示例插件初始化链静默瘫痪；`luaExt.on` disposer
  无视 token 误删新 handler；`nvim.request`/`registerCommands` 入参守卫；
  执行层白名单契约三方对齐（`systemlist` 移出只读白名单，任意执行走 nvim.lua/ex）。
- **/rewind 数据安全**：数字参数从末尾计数颠倒为从开头计数（`/rewind 2` 曾删光
  除最后 2 条外全部历史），数字路径补确认弹窗；重建后 ✎ diff 块因去重缓存未随
  feed.clear 失效而消失的问题修复。
- **渲染修复**：diff 区域内的表格上下文行不再被表格检测抢先消费；ExtCard.update
  按上次合并态叠加（连续部分更新不再静默丢字段）；jobs 板去重不再被心跳重填抵消
  （旧板重复提交聊天流）；`??`→`||` 修复 0ms 假耗时。
- **进程生死竞态**：boot 每个 await 后检查 disposed（teardown 撞 spawn 窗口不再
  产生 ghost nvim/泄漏定时器）；nvim 启动失败退出码从 0 修正为非 0（fatal 改走
  stderr）；`nvim.channelId` 握手加超时；headless watchdog 提前布防；openPicker
  失败结算按身份校验。
- **安全/确认**：tui_command 白名单移除 `/settings`、`/memory`（破坏性参数路径）；
  `/quit` `/exit` `/restart` 加确认，nlcmd 删除单字符 `q` 路由；`/memory delete`
  加确认；market 自卸载保护修复（过滤顺序致保护恒假）。
- **Lua 前端**：`vim.uv` → `(vim.uv or vim.loop)`（0.9 崩溃）；input buffer 自愈
  重建补窗口挂载；top/bottom region q/Esc 显式传 side；at_menu 陈旧响应守卫；
  full_input footer 0.10 守卫；region_claim pcall + `{err}` 契约；reasoning 兜底
  走 ensure_reasoning（不再泄漏幽灵 buffer）。
- **命令层**：yolo 自然语言路由带固定参数（方向不再 50% 反）+ 无效参数报用法；
  /model 复用 /models 目录（真实选择器 + provider/model 校验）；/image 相对路径
  按 activeSessionCwd 解析；/new 无参走目录选择器（兑现 README 承诺）；workspace
  可选服务不再假成功；refreshHistory 存储失败可见。
- **会话生命周期**：ensureLiveSession 并发去重；rename 后台恢复会话完成/取消后
  dispose；后台恢复不再触碰全局视图状态。
- **状态栏空白回归修复（2026-09-09）**：上一批 S6 修复让 boot 恢复路径的 attach
  走 `background: true`，不再设置全局视图指针——`chatWinId` 恒为 null，
  `updateStatusline` 首行即返回，恢复会话后聊天状态栏（权限模式/模型/缓存/
  tokens/耗时/成本/spinner）整条空白。修复为 `switchTo` 在 `set_active` 后从
  Lua `ids()` 同步视图指针（chatWin 本就是共享窗口、reasoningWin 是全局面板
  状态，同步幂等），S6 的「行操作不移动可见视图」语义保留。headless dump 新增
  `## statusline` 段，使该回归可被 e2e 断言。
- **待办面板改为常驻钉住（2026-09-09）**：原实现把待办面板当「回合内状态」——
  `turn/start` 清空、`turn/end` 提交进转录，回合一结束待办块就被后续聊天内容
  顶进历史（且下回合的 todo/write 只在回合内实时更新）。现与任务板同一机制：
  未完成列表**跨回合钉在聊天区底部**（thinking 行之上），每次 todo/write 原位
  实时刷新；全部 ✓ 时一次性提交终态入转录（去重键跨回合，重复重放不再堆叠）；
  空列表只清钉住槽不入转录。smoke 断言同步更新（turn/end 不再提交、跨回合
  钉住、空列表清槽）。
- **待办落盘即清空（2026-09-09）**：宿主 `todo_write` 每次整表重发且常保留
  旧已完成项，导致面板与逐次提交的列表无限增长。修复：全部 ✓ 提交入转录后
  这些完成项进入 flushed 集合——后续整表重发不再显示、不再重复提交；重新
  打开（非 completed 状态）的项自动回归。状态栏计数与 /todo 浮窗同步使用
  flushed 视图。任务侧已由上一批 F4 的 `committedJobKeys` 保证同语义（
  jobs.list 永久返回终态任务，提交后不再混入新批次面板）。
- **弹窗内禁用 <C-o> 开面板（2026-09-09）**：光标在弹窗（/todo、/sessions、
  子代理对话…）里按 `<C-o>` 会破坏弹窗——根因两层：① 浮窗创建时继承了焦点
  窗口的 jumplist，裸 `<C-o>` 走默认跳转把浮窗 buffer 换成输入 buffer（内容
  丢失、弹窗键位失效），随后再按 `<C-o>` 命中的是输入 buffer 的面板映射 →
  面板在浮窗后打开且 `I.focus()` 抢走焦点；② 子代理输入弹窗曾显式映射
  `<C-o>` → toggle。修复：`toggle_reasoning` 加浮窗守卫（仅 chat/input/面板
  自身可触发）；`popup_core.lock_jump_keys` 对所有弹窗 buffer Nop
  `<C-o>`/`<C-i>`/`<C-^>`（`lock_popup_buffer` 内置 + 子代理视图/对话转录
  显式应用）；子代理输入与全屏编辑器 insert 模式 `<C-o>` Nop（防内置
  i_CTRL-O 吞下一键）。smoke 6g 升级为真实按键断言（jumplist 键不换
  buffer、面板不打开、内容完好、焦点不丢）。
- **首次启动 API key 引导（2026-09-09）**：boot 增加 `maybeOnboard`——
  按当前 provider 的凭证引用（deepseek→DEEPSEEK_API_KEY 等）镜像宿主 llm
  适配器的判定（credentials seam resolve → 环境变量）检查 key；未配置时
  首次启动在聊天区渲染一次性引导块（环境变量 export / 凭证文件
  ~/.dsh/.credentials.yaml 的 refs 段 / 官方 Models 页面三种方式），标记
  落盘 `~/.dsh/nvim-tui-onboarded.json`（`DSH_NVIM_TUI_ONBOARD_FILE` 可
  覆盖，供测试）；后续启动仅单行提醒不重复引导。/settings 概览新增
  「API key 凭证」段：路由→凭证引用、配置状态、凭证文件路径与配置方式。
  e2e 三路径实测：key 存在不引导、key 缺失首次引导块+标记、二次启动仅
  单行提醒。
- **/restart 终端抢占根修（2026-09-09）**：旧实现确认后立即 spawn 新 dsh 且
  `detached: true`，共四个缺陷叠加：(1) 新旧两个 nvim 并发持有终端，旧实例
  退出时的 alternate screen 恢复与 kitty keyboard protocol 关闭打在新实例的
  tui 协商上；(2) detached 后继落入独立孤儿进程组，旧 dsh 一退出 shell 立即
  判定前台作业结束、抢回终端（打印提示符、开始读键盘）——zsh 与后继 nvim
  抢键盘输入，kitty 编码序列被原样回显成 `[108;1:3u` 乱码、提示符画进 TUI；
  (3) nvim 的 `--listen` socket 在 `--cmd` 预载执行**之前**就应答 RPC——
  握手快时 attach 撞上 `module 'dsh_tui' not found`，后继只剩裸 nvim（无
  聊天框、只有 `~` 填充行）；(4) 旧 nvim 优雅退出失败走 SIGTERM/SIGKILL
  时，closeNvimWindow 在 SIGKILL 实际生效前就返回，spawn 早于旧进程死亡。
  修复四层：① `/restart` 只置 `runtime.restartPending`，`quit()` 在
  `closeNvimWindow`（**完整等待**旧 nvim 死亡，含逐级 kill 后的 exit 事件）
  + `teardown`（会话落盘）之后才拉起后继；② 后继经 `sleep 2` 延迟接管，
  **setsid 开新会话**（免疫 shell 作业组信号），而**旧 dsh 进程不退场**——
  作为 shell 前台作业的占位者存活到后继进程树退出为止（shell 持续等待、
  不打印提示符、不抢终端；后继退出时旧进程随即退出，提示符正常回归）；
  ③ boot 在 attach 前**有界轮询** `package.preload['dsh_tui']` 就位——nvim
  的 `--listen` socket 在 `--cmd` 预载执行前就应答 RPC，握手快时 attach
  撞上 `module 'dsh_tui' not found`（后继只剩裸 nvim，无聊天框、只有 `~`
  填充行）；④ 新增 `kernel/term.ts`：启动/重启前 `flushTtyInput`（tcflush
  清掉上一个死 nvim 遗留未消费的终端查询应答字节——它们会被下一个 nvim
  当按键吞掉）+ `resetTerminalModes`（重置 alt screen、kitty keyboard
  protocol、modifyOtherKeys、bracketed paste、focus/mouse 追踪等模式）；
  另为 nvim 启动失败增加 stderr 捕获（临时目录 nvim-stderr.log）与快速
  失败诊断。模拟终端（查询应答）与 script pty 全链路实测：首实例挂载 →
  /restart → 旧 nvim 完全退出 → 后继存活、preload 就位、TUI 完整挂载。
- **测试可信度**：smoke graceful-exit 不再静默放行（kill 路径硬失败）；
  面板宽度断言改为开面板前取样；`npm run smoke` 先构建；e2e 校验 harness 退出码。
- **优雅退出根修（REVIEW §8 专项排查）**：winbar `OptionSet` 重断言在 nvim 退出
  拆除阶段与选项重置形成永不收敛的循环（nvim 保持响应但永不退出，`:qa!`/`cquit`
  均中招，输入窗口自愈重建后必现）；新增 `QuitPre` 统一置 `S.quitting`（覆盖
  用户 `:qa!`/ZZ 路径）+ 重断言在退出时让位。
- **文档**：README 识图桥章节重写为官方识图模型自动切换；REQUIREMENTS 入库并随包
  发布（修复发布包内链接失效）；180ms→450ms、app-ops-check 动态派生、目录结构
  等陈旧项批量同步。

## [v0.3.3（2026-09-08）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.3.3)

覆盖提交：
[`f54bc46`](https://github.com/kovey/dsh-nvim-tui/commit/f54bc46) ·
[`ad01deb`](https://github.com/kovey/dsh-nvim-tui/commit/ad01deb) ·
[`6e3d1a0`](https://github.com/kovey/dsh-nvim-tui/commit/6e3d1a0) ·
[`6e71794`](https://github.com/kovey/dsh-nvim-tui/commit/6e71794) ·
[`b59c546`](https://github.com/kovey/dsh-nvim-tui/commit/b59c546) ·
[`920250b`](https://github.com/kovey/dsh-nvim-tui/commit/920250b) ·
[`4e2bfbc`](https://github.com/kovey/dsh-nvim-tui/commit/4e2bfbc) ·
[`a9a9e51`](https://github.com/kovey/dsh-nvim-tui/commit/a9a9e51) ·
[`38f0c23`](https://github.com/kovey/dsh-nvim-tui/commit/38f0c23) ·
[`2aaf439`](https://github.com/kovey/dsh-nvim-tui/commit/2aaf439) ·
[`4f4b743`](https://github.com/kovey/dsh-nvim-tui/commit/4f4b743) ·
[`21b7263`](https://github.com/kovey/dsh-nvim-tui/commit/21b7263) ·
[`2222bba`](https://github.com/kovey/dsh-nvim-tui/commit/2222bba) ·
[`e883e16`](https://github.com/kovey/dsh-nvim-tui/commit/e883e16) ·
[`ad72547`](https://github.com/kovey/dsh-nvim-tui/commit/ad72547) ·
[`d02d57f`](https://github.com/kovey/dsh-nvim-tui/commit/d02d57f) ·
[`c0507e4`](https://github.com/kovey/dsh-nvim-tui/commit/c0507e4) ·
[`895d81b`](https://github.com/kovey/dsh-nvim-tui/commit/895d81b) ·
[`16f7f8e`](https://github.com/kovey/dsh-nvim-tui/commit/16f7f8e) ·
[`a4e1639`](https://github.com/kovey/dsh-nvim-tui/commit/a4e1639) ·
[`66b42f8`](https://github.com/kovey/dsh-nvim-tui/commit/66b42f8) ·
[`600ac31`](https://github.com/kovey/dsh-nvim-tui/commit/600ac31) ·
[`682b81b`](https://github.com/kovey/dsh-nvim-tui/commit/682b81b)

- **目录分层重构（P1–P6）**。src 按模块建立子目录（kernel/feed/boot/
  commands/sessions/subagents/transcript/statusline/ext-api/deps/market），
  src 根仅保留 index.ts（架构守卫强制）；boot.ts 收为纯组合根
  （1024 → 175 行）；命令模块一命令一文件（40+ 个 installXxxCommand
  自注册），业务模块各自的命令文件同构；内核提供公共接口，模块间低
  耦合、模块内高内聚；新增 `scripts/check-arch.mjs`（kernel-only App
  接口、slice 域白名单、跨域写扫描、依赖方向、模块边界等 8 项断言）
  与 `scripts/app-ops-check.mjs`（域 op 注入运行时验证，op 清单从
  AppSlices 声明派生）。lib/ 干净重建，陈旧平铺产物全部清除。
- **六路并行全仓审计 + 分级修复（P1×10 / P2×25 / P3×12）**。六名审计
  代理对全部源码与 Lua 侧逐行深读、交叉实证，修复确认项：
  - P1：diff LCS DP 索引整体错位（尾部编辑整块错乱）；/attach 图片
    分支死代码 + 附件二次保存；连续图片消息第二张丢失识图模型切换；
    粘贴 data URL 未走字节契约 + 有状态正则；pendingImages 跨会话
    泄漏（新增 clearPendings op）；ui.float 全新会话必失败；/deps
    install 生产路径根推导错误；boot disconnect 无 disposed 守卫
    （hmr 重载误杀进程）；/glance 纯 no-op 接线；nvim 执行层注释
    诚实化（白名单仅存在于注释 → 明示全权信任面 + request 前缀 /
    call 只读白名单护栏 + unrestrictedExec 能力声明）。
  - P2：picker/dirPicker 单槽并发悬挂（先 settle 旧槽）；/memory
    delete 路径穿越；nlcmd「用 bash」误路由持久化损坏默认模型；
    dsh-ext 应答 msgpack 冻结；luaExt.on / registerCommands disposer
    所有权；market 卸载自保护 + CLI 超时；cleanSubagentChain 假成功；
    sendToSubagent 回显中毒；归档会话自动复活；host-events guard；
    watchdog NaN；feed flush 竞态窗口 + lastView 自愈；table 字素簇
    折行/参差行列/转义管道；任务板整板重复提交；diff 截断统计；
    Lua region bottom SW 锚点几何、at_menu 光标乱文、popups reload
    清句柄、输入 buffer wipe 自愈、boot guard 浮窗豁免、浮窗顶替补
    cancel 通知等。
  - P3：会话 cwd 语义（跨目录恢复不再读写错项目）、子代理零事件
    可打开、/archive 刷新、layoutIdx 初始态、check-arch marker
    fail-loudly、stats NaN 防线、文案括号、fb/bell 边界、e2e 加固、
    README/发布面包同步、smoke 回归用例扩充（含纠偏两条固化旧 bug
    期望的断言）。
- **设计级修复**。approval/questions 改队列（并发父+子代理请求不再
  互相覆盖挂死，teardown 全队列结算）；live 会话 LRU 软上限 16
  （冷会话 dispose + buffer 回收）；ext 状态 hmr 幂等（订阅/ready
  跨 reload 存活）；market 停用保配置（disabled 注入行体）；/sessions
  跨 cwd 会话可达；/glance vim.g 持久化；market notfound 换源链排除
  已失败源；/rewind 宿主能力依赖文档化。
- **livePopup 未播种根修（自动恢复全线失败的 reading 'kind' 家族）**。
  播种 livePopup: null、statusline 判空同挡 undefined，并复活自 P3 起
  静默假绿的 app-ops-check 探针（root ReferenceError 被自身
  uncaughtException 处理器吞掉）——现从 d.ts 派生 76 个域 op 全量
  断言 + readonly 状态字段播种探针。
- **新功能**：/models 改为 sessions 式弹窗目录（当前模型 + live
  provider 的 settings 模型目录，Enter 切换）；输入框全屏编辑模式
  （`<C-e>` 切换：近全屏浮窗像编辑普通文件，Enter 换行、Esc 命令
  模式、回车发送回常规输入框、q 丢弃）；输入框提示栏同步加入
  「C-e 全屏」。
- **启动健壮性**：dsh_tui 全部子模块预载进 package.preload，完全绕开
  vim.loader 字节码缓存（缓存污染时不再报误导性的 'loop or previous
  error loading module'）；回声去重文本与宿主存储逐字一致（连续空格
  折叠后比对，多行/缩进草稿不再重复显示）。

## [v0.3.2（2026-09-07）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.3.2)

覆盖提交：
[`de24a5e`](https://github.com/kovey/dsh-nvim-tui/commit/de24a5e) ·
[`1b1864b`](https://github.com/kovey/dsh-nvim-tui/commit/1b1864b) ·
[`2d46e9c`](https://github.com/kovey/dsh-nvim-tui/commit/2d46e9c) ·
[`656814c`](https://github.com/kovey/dsh-nvim-tui/commit/656814c) ·
[`8fdf1de`](https://github.com/kovey/dsh-nvim-tui/commit/8fdf1de) ·
[`cc038f3`](https://github.com/kovey/dsh-nvim-tui/commit/cc038f3) ·
[`e477c5f`](https://github.com/kovey/dsh-nvim-tui/commit/e477c5f) ·
[`1fd8e70`](https://github.com/kovey/dsh-nvim-tui/commit/1fd8e70) ·
[`86fec6c`](https://github.com/kovey/dsh-nvim-tui/commit/86fec6c) ·
[`b010056`](https://github.com/kovey/dsh-nvim-tui/commit/b010056) ·
[`bb13252`](https://github.com/kovey/dsh-nvim-tui/commit/bb13252) ·
[`1e15d42`](https://github.com/kovey/dsh-nvim-tui/commit/1e15d42) ·
[`096195b`](https://github.com/kovey/dsh-nvim-tui/commit/096195b) ·
[`9939404`](https://github.com/kovey/dsh-nvim-tui/commit/9939404) ·
[`728b6cb`](https://github.com/kovey/dsh-nvim-tui/commit/728b6cb) ·
[`9284a1b`](https://github.com/kovey/dsh-nvim-tui/commit/9284a1b) ·
[`187906a`](https://github.com/kovey/dsh-nvim-tui/commit/187906a) ·
[`7d62519`](https://github.com/kovey/dsh-nvim-tui/commit/7d62519) ·
[`fc0fb24`](https://github.com/kovey/dsh-nvim-tui/commit/fc0fb24) ·
[`3e3c8d9`](https://github.com/kovey/dsh-nvim-tui/commit/3e3c8d9) ·
[`39a8070`](https://github.com/kovey/dsh-nvim-tui/commit/39a8070) ·
[`4d2fa5c`](https://github.com/kovey/dsh-nvim-tui/commit/4d2fa5c)

- **架构切片重构（P0–P2 + I1/I2 + 跨域收口）**。app.ts 的 116 个平铺状态
  成员按域收拢为六个 slice（runtime/sessions/ui/ext/trans/agent），核心
  服务实现外移到 owner 模块，App 收敛为 kernel 原语（19 项）+ slice 壳，
  app.ts 794 → 498 行：
  - **P0 切片**：116 个历史平铺成员改 get/set 访问器转发进 slice
    （buildApp 重写为 slices 字面量 + FLAT_FIELDS 映射 + defineProperty
    转发），现有模块零改动、tsc 全绿；
  - **P1 落地**：删除平铺字段与访问器，全模块机械改写为
    `app.slices.<域>.field` 站点级访问，sessions 注册表改名 `live`
    （`app.slices.sessions.live`）；installMarketInstall/installDeps 试点
    签名收窄为 `(app, AppSlices['agent'])`，闭包链同步穿参；
  - **P2 边界守卫**：新增 `scripts/check-arch.mjs` 并入 `npm run check`
    ——App 接口 kernel-only（遗留平铺哨兵字段不得回归）、slice 域名白名单、
    src 模块零遗留平铺访问三项断言；
  - **I1 服务外移**：13 个核心服务实现搬入 owner 模块（sessions 的
    readState/recordState/refreshHistory/refreshList、transcript 的
    readFileSnapshot/maybePushFileDiff、subagents 的 feedForSubagent、
    commands 的 registerCommands/commandCatalog/refreshCommandCatalog、
    boot 的 exitDiag/closeNvimWindow/teardown/quit——boot 入口同步注入、
    任何 await 前就位），createApp 留壳；check-arch 增 MOVED_SERVICES
    哨兵，i1-services-check 运行时验证壳默认值 + 注入后各服务真实行为；
  - **I2 默认值外移**：slice 默认值由 owner 模块 install 时注入自己的域
    （runtime→boot 拆出 installRuntime 最先调用、ext→ext-api、
    sessions+ui.activeFeed→sessions、trans+ui.diff→transcript、ui 表面→
    statusline、ui.feedForSubagent+agent 子代理部分→subagents、agent 主体→
    commands），命令注册设施与 commandSpecs 存储回归 kernel（t=0 存在）；
    check-arch 增 MOVED_STATE 哨兵（createApp 不得再种 slice 初始状态）；
  - **跨域读收口**：slice 状态数据成员全部 readonly，owner 经 WritableSlice
    视图写入；21 个域操作方法（agent 13 / ext 2 / runtime 4 / boot 2 辅助）
    收口 38 处历史跨域状态写，check-arch 增非 owner 文件跨域写扫描；
  - **审查修复**：子代理注册表函数（listSubagentChildren/
    seedRunningSubagents/cleanSubagentChain/runningSubagentsOf + zstd
    判定）归位 sessions 域，install 期跨域注入清零；spinnerStep 补回帧
    取模（帧索引不再越界）；ext 域 setPendingCardInput/fireExtReady 此前
    只声明未注入（Object.assign 逃过 tsc，boot 的卡片输入/ready 路径会
    TypeError）——已在 installExtApi 注入，并新增
    `scripts/app-ops-check.mjs` 运行时守卫（19 个 ops 全量注入断言 +
    spinner 取模/卡片 pending 回环）并入 check 堵住该盲区；
  - **验证**：tsc check / build / smoke×3 全绿，完整 install 链探针
    （A–H 全通）+ services 探针 + panel-stack/table-wrap 回归通过。

- **EXT-API：ui.region 四边停靠槽 + Node 侧多块并发（slot 机制）**。
  - **region 四边停靠槽**：浮动窗口停靠从右/左两缘泛化为四边——右/左
    纵向列栈（panel 同款）、上/下横向行栈（显式 width 优先、权重分摊剩余
    预算、90% 屏宽挤压），每 ext 每边一块、同边重复 claim 拒绝、跨边并存；
    Lua 侧原语 `api.region_claim/release`，`panel_claim/release` 保留为
    right/left 别名，`region_reflow` 泛化原 panel_reflow（四边独立计数，
    reasoning 面板仍排右缘列底，VimResized/toggle/注销统一走它）；硬约束
    不变——仅 editor-relative 浮窗、聊天区/输入框布局永不改变、无分屏；
    capabilities 增 region，handles() 增 regions（固定边序、首边优先）；
    smoke 13l 覆盖四边栈几何与聊天/输入几何不变断言。
  - **Node 侧多块并发**：`ui.panel`/`ui.region` 增 slot 机制（槽名映射伪
    extId：default 沿用 `__node__` 兼容、其余 `__node_N`，`__node*` 前缀
    保留、Lua 侧 register 拒绝抢注）；同槽同边重复 claim = 释放旧块换新块
    （releaseClaim），panelRelease/regionRelease(slot?) 按槽释放（无参仅
    default）；句柄新增 slot + release()；`ui.panels()` 盘点全部面板；
    teardown 钩子 extNodeCleanup——quit/teardown 关窗前先释放槽位再广播。
    Lua 侧零改动；fake-app 验证多槽并发/替换语义/default 兼容/句柄释放/
    盘点/teardown 清理。

- **卡片动作确认/输入型交互（kind=confirm/input）**。ExtCardAction 增加
  kind 字段，`dsh-ext-card-activate` 分派按类型走三条路：plain 直发；
  confirm 弹选择器确认（条目补 ⚠/✎ 角标，先看到后果再触发）；input 进入
  pendingCardInput 单槽（输入框预填 inputDefault + notice 提示），
  `dsh-input` 拦截先于 `tui:input` 广播——空输入取消、卡片失效自动取消、
  分派入口统一清旧 pending（旧 pending 不再劫持下一次输入）；headless 下
  confirm/input 退化为 plain。动作 API 拆分为 resolveCardAction（渲染期）
  与 fireCardAction（触发期）；smoke 13i2 覆盖三种形态最终值断言。

- **待办/任务面板实时化 + 钉底化**。
  - **修复：待办清单状态实时更新（不再堆叠旧副本）**。todo 块此前每次
    重发全量清单都 append 新副本，状态更新被旧块淹没；现在 feed 跟踪当
    回合活块（todoBlockStart/todoBlockLen），重发时 base.splice 原位替换
    + shiftExtCards 偏移修正（复用 ext-card 模式），空清单移除块，
    turn/start 重置；smoke 6a2 断言单块/原位更新/旧行消失/空移除。
  - **/tasks 弹窗化 + 聊天区实时任务板**：tasksCommand 改弹窗列表
    （openPicker，选中 kill:<id> 即取消，保留 `/tasks kill <id>` 直呼
    路径）；feed 新增 setJobsBlock 常驻任务板（jobsBlockStart/Len/Key，
    同内容 no-op、变更原位 splice+shiftExtCards、空列表移除）；
    refreshBgJobs 由 onJobsChanged/onJobDone 事件驱动，把
    「⚙ 任务 N 项 · X 运行中 + 状态图标行」实时重发到活跃会话 feed。
  - **面板钉底化**：todoLiveRows/jobsLiveRows 钉底活行槽——flush 组装在
    activity 行之前（流式内容顶不走、永不遮挡 thinking）；todo 全 ✓ 才
    base.push 提交进聊天流，未完成留在钉底实时更新，turn/end 以最终状态
    提交；setJobsBoard 同内容 no-op，commitJobsBoard 终态落盘（替换原
    splice 机制）；rec.jobsCache 缓存 jobs.list 与 onJobDone 合并结果
    （live 列表掉落的运行态兜底 killed）。smoke 6a2/6a2b 重写：钉底位置
    （头部=len-4、thinking 恒为末行）、原位更新、全 ✓ 提交进流、turn/end
    兜底提交、终态提交。
  - **修复：终态面板被 30s idle 心跳反复重发**。jobs.list 终态后仍返回
    任务、缓存清空被心跳重新填充 → 终态板无限重复提交（实测 89/119/149s
    三连）；todo 全 ✓ 重发同列表同理。现在终态提交 key = id:status 排序
    拼接（不含 elapsed），rec.committedJobsKey 保证一批只提交一次（新批次
    新 id 自然重新走钉底→提交）；feed 的 lastTodoKey 回合内去重
    （turn/start 重置）；jobs-commit-probe 验证运行态三连钉底零提交 /
    终态三连只提交一次 / 新批次再走全流程。
  - **/tasks 与 /todo 弹窗实时同步**：openLivePicker + update_picker 原位
    重渲染（行集/取值表原位替换、窗口高度自适应、光标越界收敛、无 picker
    时 no-op）；弹窗打开期间 jobs 事件链与 todo/write foldEvent 推送最新
    行（图标/耗时/状态实时刷新）、结算时注销 updater；smoke 覆盖
    update_picker 全语义。

- 文档同步：ARCHITECTURE.md 固化切片方案与 install 体三原则；EXT-API.md
  补 region/slot/capabilities；README 命令数 60 → 61；check / build /
  smoke 全绿。

## [v0.3.1（2026-09-05）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.3.1)

覆盖提交：
[`cb2ba38`](https://github.com/kovey/dsh-nvim-tui/commit/cb2ba38) ·
[`a64a736`](https://github.com/kovey/dsh-nvim-tui/commit/a64a736) ·
[`b955980`](https://github.com/kovey/dsh-nvim-tui/commit/b955980) ·
[`1af0d92`](https://github.com/kovey/dsh-nvim-tui/commit/1af0d92) ·
[`7cb811e`](https://github.com/kovey/dsh-nvim-tui/commit/7cb811e)

- **修复：启动时旧会话恢复失败导致整个 dsh 进程闪退**。
  （issue [#5](https://github.com/kovey/dsh-nvim-tui/issues/5)：0.3.0 安装后
  `dsh --profile nvim` 闪一下就退出——旧会话恢复失败直通 boot 外层 catch →
  `quit(1)`，整个 dsh 进程随 TUI 一起退出）。
  此前启动时恢复会话（`resumeSessionId` 显式指定或自动恢复上次会话）一旦
  reject（旧版本/不兼容的会话日志等），rejection 直通 boot 外层 catch →
  `quit(1)`，整个 dsh 进程随 TUI 一起退出。现在 boot 恢复路径改为
  `resumeOrFresh` 兜底：恢复失败时先把错误写入错误日志（含会话 id 与原因，
  不再无痕），随后打开一个全新会话，并在新会话的聊天窗口提示
  「⚠ 恢复会话失败 <id> — <原因>（已新建会话）」；自动恢复成功仍显示原有
  「已自动恢复上次会话」提示，失败时不再误显示。旧会话仍在 `/sessions`
  列表中，可随时重试打开。新建会话本身失败仍视为致命错误（loud-fail）。

- **补全三个此前仅有占位目录、无处理器的命令**：
  - `/dir [路径]`：目录浏览浮窗（Enter 目录进入 / 文件在新标签页打开，
    gt/gT 切换）；
  - `/lines [路径]`：文件行视图（只读浮窗，`i` 打开编辑；无参弹目录选择器）；
  - `/history`：输入历史浏览（最新在前，多行条目以 ↵ 折叠展示、Enter 回填
    原文，q/Esc 关闭）。

## [v0.3.0（2026-09-04）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.3.0)

覆盖提交：
[`b2f51be`](https://github.com/kovey/dsh-nvim-tui/commit/b2f51be) ·
[`8b44f34`](https://github.com/kovey/dsh-nvim-tui/commit/8b44f34) ·
[`d050f9c`](https://github.com/kovey/dsh-nvim-tui/commit/d050f9c) ·
[`0459fe5`](https://github.com/kovey/dsh-nvim-tui/commit/0459fe5) ·
[`3ab46e5`](https://github.com/kovey/dsh-nvim-tui/commit/3ab46e5) ·
[`5d965d1`](https://github.com/kovey/dsh-nvim-tui/commit/5d965d1) ·
[`6db735c`](https://github.com/kovey/dsh-nvim-tui/commit/6db735c) ·
[`f9aaa87`](https://github.com/kovey/dsh-nvim-tui/commit/f9aaa87) ·
[`1574e7e`](https://github.com/kovey/dsh-nvim-tui/commit/1574e7e) ·
[`dc39bd6`](https://github.com/kovey/dsh-nvim-tui/commit/dc39bd6) ·
[`e051765`](https://github.com/kovey/dsh-nvim-tui/commit/e051765) ·
[`a50a07e`](https://github.com/kovey/dsh-nvim-tui/commit/a50a07e) ·
[`5cd0ded`](https://github.com/kovey/dsh-nvim-tui/commit/5cd0ded) ·
[`7447045`](https://github.com/kovey/dsh-nvim-tui/commit/7447045) ·
[`c7501ba`](https://github.com/kovey/dsh-nvim-tui/commit/c7501ba) ·
[`689d4af`](https://github.com/kovey/dsh-nvim-tui/commit/689d4af)

- **插件开放接口（EXT-API，P0–P4）**。本插件对外开放稳定接口，其他 dsh 插件
  与 nvim 插件可在 TUI 内渲染 UI、使用 nvim 窗口、读写输入、订阅会话事件：
  - Node 面（dsh 插件）：`ctx.get('nvim-tui')` → `TuiExtApi` —— nvim 执行层
    白名单（request/call/lua/ex，带超时）、ui 原语（card 可原地更新/关闭、
    float/picker/notice/statuslineSegment、右缘 panel 单槽）、斜杠命令注册
    （重名拒绝）、`tui:*` 生命周期事件（晚订阅补发）与 onSessionEvent 镜像
    订阅、dsh-ext 双向总线（luaExt.call/emit/on，**有界应答**：每条请求
    30s 内必回，超时回结构化错误、处理器后台继续）。
  - Lua 面（TUI 实例内的 nvim 插件）：`require('dsh_tui').api` —— 登记制
    register/unregister（所有权守卫放行已登记窗口，未登记维持严管）、
    float_open/close、panel_claim/release（单槽互斥、resize 重锚定、q/Esc
    释放）、before_submit 否决/改写、Lua 侧斜杠命令（并入 / 补全目录）、
    rpc_call/rpc_register 双向总线、session-event 镜像与
    `User DshTui*` 事件族（payload 经 api.last_event() 读取）。
  - 版本协商：boot handshake（EXT_API_VERSION 主版本比对，不匹配 notice）；
    状态表钉在 `_G.__dsh_tui_state` 单例（vim.g 走 Dict 转换丢同一性），
    vim.loader.enable / rtp 重建后模块重载仍共享同一注册表。
  - 文档与示例：docs/EXT-API.md；examples/nvim/git-panel.lua 与
    examples/dsh-plugin/（进入 npm files 白名单）；smoke 新增扩展接口全
    覆盖段（含 boot 守卫豁免、双向 RPC、钩子、命令目录合并、注销清理）。

- **扩展接口增强（1/2/3/4）**：
  - **dsh-ext 有界应答**：`vim.rpcrequest` 实测阻塞不可从 Lua 取消，但阻塞
    期间 nvim 继续处理事件（处理器内嵌套 nvim 调用安全，据此移除了错误的
    死锁守卫）；runner 对每条请求做超时竞速（默认 30s，`luaExt.on` 可
    per-handler 覆盖、`luaExt.call` 可 per-call 覆盖），超时回结构化错误、
    处理器后台继续、结果丢弃。
  - **Lua 侧晚订阅补发**：User 事件保持实时流不重放；晚加载插件
    （lazy.nvim VeryLazy）用 `api.snapshot()`（boot/会话/窗口句柄快照）+
    register 的 `on_ready`/`on_active_session` 同步回调对齐初始态。
  - **卡片交互化**：`ui.card` 的 actions + `onAction` 变成真交互——卡片在
    chat 缓冲获得渲染行块 extmark（flush 期跟踪 markdown 变换后的行范围），
    光标停在卡片上按 `1-9` 直接触发动作、`Enter` 弹出动作选择浮窗
    （复用 TUI picker）；`dsh-ext-card-activate` 路由到回调。
  - **多面板并发**：面板从单槽改为**列栈**——每个 extId 一块，按 claim 顺序
    自上而下堆叠（右缘，`side='left'` 支持左缘），`height` 显式行数或权重
    分摊剩余预算，超预算等比挤压；reasoning 面板入栈排在列底、toggle 与
    VimResized 统一走 `api.panel_reflow()`；注销/面板被外力关闭时出栈并
    重排。

- **/sessions 会话分组（移入工作区 / 移出分组）**。会话行操作菜单新增
  「移入工作区 / 移出分组」：列出全部工作区选择 attach（官方 registry 校验
  会话规范化 cwd === 工作区路径，不匹配的错误原样透出 notice），当前所在
  工作区时提供「移出分组」；`WorkspaceEntityLike` 类型补 attachSession/
  detachSession（配套 dsh-workspaces-adapter 需透传 attachSession）。

- **markdown 表格每行分割线**：每个数据行都带自己的 `├…┼…┤` 分割线
  （此前仅表头下有一条），末行分割线闭合为底框；流式期间末尾保留 `├…┤`
  作为「还有行」提示，回合结束替换为 `└…┘`。折行产生的续行不加分割线，
  保持同一逻辑行的视觉分组。

- **修复：markdown 表格超宽内容折行错乱**。列宽原先取整列最长单元格且无
  上限——超宽表格被 nvim 软折行后，续行没有 `│` 边框、框线错位。现在
  `renderTable` 增加最大宽度预算（chat 用视口宽度、思考面板用面板实际
  宽度，2s 节流缓存）：超宽时从最宽列开始收缩（下限 3），单元格按显示
  宽度（CJK/emoji 计 2 列）折行，**每一行续行都带完整 `│…│` 边框**，表
  格整体始终在视口内、不再触发软折行。

## [v0.2.16（2026-09-04）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.2.16)

覆盖提交：
[`482ad5c`](https://github.com/kovey/dsh-nvim-tui/commit/482ad5c) ·
[`bb19bd8`](https://github.com/kovey/dsh-nvim-tui/commit/bb19bd8)

- **会话管理：/sessions 行操作菜单 + 重命名持久化**。会话行新增操作菜单
  （打开 / 重命名 / 归档，官方 workspace browser 行菜单对齐；宿主无公开
  会话删除 API，归档即官方「从列表移除」方式）；重命名走「下一条输入作为
  新标题」流程，历史会话重命名**不切换视图**（拆出 ensureLiveSession：
  后台恢复 + 挂载 + 回放，不 switchTo）；修复重命名标题重启丢失——持久化
  SessionHeader 不含 title，历史行标题改读宿主 projection cache
  （`sessionProjectionCache.cachedSnapshot(header, inheritedEventCount,
  ['title'])`，零 IO，与官方 api-session-controller 同路径），refreshList
  历史条目不再硬编码空标题。

- **修复：diff 卡片内围栏标记导致其后 markdown 表格不再美化**。根因是
  表格转换曾是独立预扫描（transformTables 遍历整个视图），不认 diff
  区域——diff 卡片内逐字渲染的奇数个代码围栏行把预扫描的 fenceOpen 卡死
  为「围栏内」，此后所有 markdown 表格永远按原文渲染（症状：粗体/反引号
  被剥但表格未转框线，真实会话回放复现）。修复：表格检测并入渲染主循环，
  与 diff 区域/代码围栏共用同一状态机；思考面板与用户回显也补上表格美化
  （面板含表格时切全量重写、保持增量快路径；用户回显表格框线化并保留
  `> ` 引用前缀）。smoke 新增四个表格回归用例（助手消息 / 用户回显 /
  思考面板 / diff 围栏后表格）。

## [v0.2.15（2026-09-04）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.2.15)

覆盖提交：
[`c912e85`](https://github.com/kovey/dsh-nvim-tui/commit/c912e85) ·
[`e32d65f`](https://github.com/kovey/dsh-nvim-tui/commit/e32d65f) ·
[`c4cda22`](https://github.com/kovey/dsh-nvim-tui/commit/c4cda22) ·
[`6a1602f`](https://github.com/kovey/dsh-nvim-tui/commit/6a1602f) ·
[`ec2e66f`](https://github.com/kovey/dsh-nvim-tui/commit/ec2e66f) ·
[`483caac`](https://github.com/kovey/dsh-nvim-tui/commit/483caac) ·
[`188d695`](https://github.com/kovey/dsh-nvim-tui/commit/188d695)

- **修复：子代理链清理的截断分支是死路径（truncateStored 在 alpha.5/rc.1
  均不存在），存储从未真正释放**。改用官方 raw-artifact 面重写：
  `supportsRawArtifacts` + `locate()` 取物理路径 + `readRaw()` 取解码记录，
  把已结束子代理的日志重写为「仅 header」的 frame-per-record zstd 产物
  （tmp+rename 原子写，镜像后端写者；仅 zstd 魔数产物、仅非 live 会话，
  异常一律跳过）。实测真实子代理产物 1.17MB → 206B。清理后同时调用官方
  `workspaceRegistry.archiveSession` 隐藏（本地账本保留为列表过滤）。同时
  删除 /rewind 中不可达的 truncateStored 死块（rc.1 Session 无 truncate，
  /rewind 已由前置守卫优雅降级为 /fork 提示）。smoke 新增帧扫描器验证
  encodeSessionLog 的 frame-per-record 布局逐帧 round-trip。

- **升级：dsh 依赖锚点 alpha.5 → 0.1.2-rc.1 + 全量 API 核对**。
  peerDependencies（dsh-agent / dsh-llm / dsh-tools）与 devDependencies
  抬升至 `^0.1.2-rc.1`，workspace node_modules 同步刷新。适配核查：
  rc.1 与 alpha.5 的 14 个依赖包 lib/types 逐文件零差异；TUI 消费的宿主
  服务方法逐一在 rc.1 定义中验证（jobs / subagents / workspaceRegistry /
  agentPresets / permissionPresets / fileReferences / settings / sessionQuery
  / messageFeedback / goals / tools / pluginInventory / agentDefaultModel /
  sessionPersistence 等）。真机验证：rc.1 宿主冷启动零错误 +
  真实模型 e2e 回合 PASS。README/UPGRADE 同步 rc.1（next dist-tag）。

- **修复：@ 引用文件在输入行首位时不弹补全**。检测正则要求 @ 前存在一个
  非字母字符，行首没有前置字符 → 永不匹配。现在行首 token 用独立分支显式
  匹配（start=0）；同时把 @ 的 0-based 字节偏移随 dsh-at-query 通知传给
  runner 并回传给 set_at_menu（此前偏移从未传递，accept 的拼接位置恒为 0，
  行中引用会替换整段前缀）。smoke：行首/行中检测与偏移断言；waitNote 改为
  弹出语义 + drainNotes 辅助（消除陈旧通知导致的重复消费）。

- **修复：新会话没有主页介绍与鲸鱼动画**。空态判定只看「缓冲区是否为空」，
  而每个新会话的首条内容就是 attach 时的 boot banner notice（`· dsh-nvim-tui
  …`）→ 空态永远不成立，hero 欢迎块与鲸鱼壁纸从未渲染。现在**仅含 notice
  行（`· ` 前缀）的 feed 也算空态**：hero + 鲸鱼照常渲染，banner/「session X」
  等 notice 保留在英雄块下方可见；一旦出现真实内容（用户/助手行）即隐藏。
  顺带修复同块内 `parsed` 数组未清空、与 `lines` 长度错位的隐患。smoke
  新增空态三断言（banner-only 渲染 hero / notice 保留 / 真实内容后隐藏）。

- **修复：后台 bash 运行时状态栏误显「○ idle」**。此前 spinner 只由
  `agent/status` 驱动——后台任务（tool-jobs）在跑、agent 空闲时状态栏显示
  空闲，让人以为任务停了。现在订阅 `jobs.onJobsChanged`/`onJobDone`（+30s
  空闲兜底刷新），活动会话的 running/stopping 后台任务计数进 `rec.bgJobs`：
  空闲但 bgJobs>0 时鲸鱼继续旋转、徽章显示 `🔧 后台 N`；后台任务结束时
  在聊天区 notice 其 label 与结果。badge 组合抽为纯函数 `runningBadge`
  （smoke 覆盖四态）。

## [v0.2.14（2026-09-03）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.2.14)

覆盖提交：
[`2e3b730`](https://github.com/kovey/dsh-nvim-tui/commit/2e3b730) ·
[`5f451e5`](https://github.com/kovey/dsh-nvim-tui/commit/5f451e5) ·
[`62ea542`](https://github.com/kovey/dsh-nvim-tui/commit/62ea542) ·
[`834b2c4`](https://github.com/kovey/dsh-nvim-tui/commit/834b2c4) ·
[`6b3cc34`](https://github.com/kovey/dsh-nvim-tui/commit/6b3cc34) ·
[`7b1a872`](https://github.com/kovey/dsh-nvim-tui/commit/7b1a872) ·
[`25ea711`](https://github.com/kovey/dsh-nvim-tui/commit/25ea711) ·
[`834327f`](https://github.com/kovey/dsh-nvim-tui/commit/834327f) ·
[`6b85e8f`](https://github.com/kovey/dsh-nvim-tui/commit/6b85e8f)

- **升级：@deepseek-ai peer 依赖锚点 alpha.4 → alpha.5**。
  peerDependencies（dsh-agent / dsh-llm / dsh-tools optional）与
  devDependencies（dsh-tools）抬升至 `^0.1.2-alpha.5`，workspace
  node_modules 同步刷新为 alpha.5（含 cordis 4.0.2）；check / build /
  smoke 全绿（TUI 消费面零改动适配——alpha.5 的 SessionSeq 移除
  `Session.events` 等破坏性变更在 v0.2.12 已适配，本次仅锚点抬升）。

- **移除 vision-bridge 依赖，识图改为官方识图模型自动切换**。
  清理自制 dsh-vision-bridge 插件（profile bundles/dependencies 已移除，
  TUI 的 ServiceMap、图片闸门、/deps 检查项全部下线）；新识图路径：图片
  消息发送时，当前模型声明 image 模态 → 直接发送；否则从目录中寻找官方
  识图模型（deepseek-v4-flash-vision-exp → deepseek-vl2 → deepseek-vl）
  临时切换（`rec.visionTmp` 记录原选择 + 切换时刻），回合结束按
  `turn/start` 时序自动切回（switchAt 判定保证排队的普通回合不受影响）；
  目录无识图模型时 fail fast 并给出 settings.yaml 装配提示。settings.yaml
  已加入 `deepseek-v4-flash-vision-exp`（inputModalities: [text, image]，
  dsh-llm-deepseek 默认目录同款）。历史带图消息警告文案同步去识图桥化。
  /deps 的「官方识图模型」检查替代原 vision-bridge/OCR 两项。
  check/build/smoke 全绿，dump-config 99 行 0 重复、vision-bridge 已卸载。

- **新增：/deps 依赖体检 + 一键装配**。50+ 命令的宿主/第三方依赖集中体检：
  - 主机插件 10 项（agent-presets / cordis-host-runner / file-reference /
    workspace / plugin-inventory / message-feedback / session-reference /
    session-stats / code-runtime / subagent-model-selection-settings）按
    运行时服务键实查；配置生效性 3 项（/search 索引 openAt、vision-bridge、
    feishu 凭据）；系统命令 2 项（pnpm、本地 OCR 二进制 feishu-ocr）。
  - `/deps` 浮窗分组报告 ✓/✗/⚠；`/deps install` picker 选择后把缺失行
    幂等写入 profile 的 cordis.patch.yml（结构行解析忽略注释、防重复 id、
    包存在性先探 dsh 安装目录），loader 用户补丁 watcher 热重载生效。
  - 冒烟覆盖：patch 行解析（注释不算行）、包探针（真/假包）。
  - check / build / smoke 全绿，真实 harness 冷启动零错误。

- **修复：/workspace、/archive 与 /sessions 工作区分组不可用（服务键名错误）**。
  命令核查看板发现 TUI 消费 `ctx.get('workspaces')`，而 alpha.5 的
  `dsh-workspace` 注册键是 `workspaceRegistry`（profile 装配行本身正确）——
  `/workspace` 恒报「服务未装配」、`/archive` 恒「归档不可用」、`/sessions`
  静默退化为无分组列表。4 处消费点 + ServiceMap 键名已改为
  `workspaceRegistry`；方法签名逐一对齐 alpha.5 WorkspaceRegistry
  （list/create/delete/archiveSession/archivedSessionIds/实体 setTitle），
  全部匹配无需改动。顺带启用 `/search`：profile patch 覆盖
  `session-query-sqlite` 为 `openAt: first-search` + 持久化路径
  `dshHomePath('session-query.db')`（dsh-base 默认 :memory: + never 库从不
  建立，搜索恒空）；首次搜索触发全量索引。check/build/smoke 全绿，
  dump-config 验证 100 行 0 重复。

- **移除：历史会话恢复失败的本地兜底（boot 自动恢复 catch → 新建会话）**。
  dsh 0.1.2-alpha.5 的持久化读取已官方修复损坏日志的处理——扫描器遇到
  seq gap 时保留连续前缀并持久化截断修复（不再硬失败），此前
  「恢复失败 → 静默新建会话」的本地 workaround 会掩盖真实错误；现已移除，
  恢复失败将如实上抛（真故障 loud-fail，损坏日志由官方修复路径正常打开）。

- **重构：runner 侧 index.ts 拆分（4440 行 → 领域模块）**。共享状态与核心
  服务收拢为单一 `App` 对象（`src/app.ts`，对应 nvim 侧 `state.lua` 的角色）：
  index.ts 降为纯组合根（对应 `init.lua` 门面），行为域拆入
  `statusline.ts`（状态栏/glance/whale 动画）、`sessions.ts`（会话生命周期 +
  会话类命令）、`subagents.ts`（子代理目录/回放/对话窗）、`transcript.ts`
  （转录修复/导出/trajectory/rewind/queue）、`commands.ts`（消息发送 + 通用
  斜杠命令）、`market-install.ts`（插件市场安装）、`boot.ts`（nvim 启动/通知
  循环/宿主事件接线）。模块通过 `app.registerCommands()` 注册自己的命令、
  install 阶段填充跨模块槽位（late binding），新增功能只需落进所属模块——
  纯重构，行为不变，check/build/smoke 全绿。顺带修复 onCommand 里
  `/skills:` 前缀重复调用两次的旧 bug。

- **新增：子代理对话窗**——`/subagents` 对 continuable 子代理打开对话窗口，
  像跟主代理聊天一样发消息：
  - 窗口上部为子代理实时转录（思考内联流式、回复、工具卡，复用
    FeedRenderer 只读回放渲染层），下部为内嵌单行输入（Enter 发送 ·
    Esc 关闭回主线 · `<C-CR>` 换行 · `<Up>/<Down>` 窗口内历史 · `<C-o>` 面板），
    输入多行时自动长高、转录窗同步缩短，整体占位不变。
  - 发送链路：`dsh-subagent-send` rpcnotify → 乐观回显气泡（与 harness 的
    user/message 回放 FIFO 去重，不双渲染）→ 官方 symbol 键 host prompt 队列
    `Symbol.for('dsh.subagent.queuePrompt')`（人机 prompt，source kind=user）：
    运行中子代理排队为下一回合（窗口内 `⏳ 已排队` 提示），已结束子代理自动
    冷恢复；主聊天同步 `➤ 已发给子代理 X` notice。
  - 修复：发送报「subagents 服务未装配」——服务实例上不存在公开 `followup`
    方法（此前调用的是幻影 API），改调 symbol 键的 `queueSubagentPrompt`
    host 队列，`/subagents` 快捷续聊路径一并修复。
  - 修复：发送报「Cannot read properties of undefined (reading
    'requireContinuations')」——symbol 键方法内部依赖 `this`
    （服务实例），必须以 `.call(service, …)` 绑定调用，不能提取为裸函数。
  - 修复：输入行无边框、与转录框之间留一行空隙——输入浮窗改为自带圆角边框
    （顶边紧贴转录框底边，构成一个连续完整的聊天框），操作提示移入输入行
    底边框；`resize` 改用局部配置合并，多行输入时保留标题/边框/提示。
  - 与只读思考链回放互斥（开一个关另一个）；`/subagents` 操作菜单新增
    「打开对话窗口」项，打开时清除「下一条输入发给子代理」快捷寻址。
  - 新模块 `nvim/lua/dsh_tui/subagent_chat.lua` + runner 侧
    `openSubagentChat` / `sendToSubagent` + smoke 全覆盖。

- **修复：活动指示（`·· thinking · Xs` / `🔧 工具 · Xs` / `◇ 子代理 · Xs`）
  被流式输出顶到聊天框中间**。指示行原先渲染在已提交内容与流式 tail 之间，
  内容在它下方持续流入时它随之上移。现在它固定渲染在视图**最底部**
  （tail 之后），内容始终在指示行上方流入，位置不受聊天内容影响；
  子代理运行 + 主线回复同时流式输出时，`◇` 指示行保持在聊天框最后一行。
  Markdown 表格的"流式无底边框"逻辑同步适配（表格后面跟的指示行不计入
  "表格之后仍有内容"的判定）。

## [v0.2.13（2026-09-02）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.2.13)

覆盖提交：
[`281ed22`](https://github.com/kovey/dsh-nvim-tui/commit/281ed22)

- **修复：alpha.4 下旧版会话打不开（自动恢复 / `/sessions` 恢复全部失败）**。
  alpha.4 的 SessionSeq 品牌化重构移除了 `Session.events` 公共属性（改用
  `snapshotEvents()` / `ownEvents()`），v0.2.12 适配时遗漏了消费面——
  `resumeSession` 读 `session.events.length` 直接抛
  `TypeError: Cannot read properties of undefined (reading 'length')`，
  每次打开旧会话都被兜底成新建会话。本次修复：
  - 统一 `sessionEvents()` 读取器（`snapshotEvents()` 优先、alpha.3 的
    `events` 兜底），覆盖全部 7 处消费：历史恢复、孤儿工具调用修复、
    `/trajectory`、`/rewind`、`/preset` 空白判定、子代理回放视图。
  - **`/fork` 重写为 alpha.4 官方种子契约**（对照
    dsh-api-session-controller 同款实现）：新鲜子会话 id +
    `agents.create({ seed, inheritedEventCount, meta.isSeeded })`——旧路径
    `sessions.fork() → child.events → meta.seedLength` 在 alpha.4 双重失效
    （fork 已把子会话注册进 store、`meta.seedLength` 为非法 header 字段）。
    种子切割规则：最后一个 `turn/end` 之后截到下一 `turn/start` 之前
    （保证平衡回合前缀，无开放回合/悬空工具调用），并用真实 alpha.4
    Session 校验器验证通过。
  - 验证：真机 headless 恢复 alpha.3 旧会话（41 事件全量回放）通过；
    check / build / smoke 全绿。
- **修复：交互中选择会话/执行命令时 dsh 整个进程退出（终端留下乱码，
  zsh 报 command not found）**。根因链：alpha.4 宿主新增 fail-loud——
  **任何 unhandledRejection 都会整体 dispose 并 `process.exit(1)`**（终端
  打印 `dsh: fatal load failure: …`，且因 runner 静音了 console、宿主直写
  stderr，任何日志都留不下）。而命令表里 `/sessions`、`/new`、`/fork`、
  `/model`、`/rewind` 等 20 个命令用 `fn: () => void cmd()` 火发即忘，
  `onCommand` 调用处也无异步 catch——`/sessions` → 选择会话 →
  `resumeSession` 一旦 reject（损坏的旧日志 / 任意宿主异常），rejection
  直接脱缰 → 宿主 fail-loud 杀进程。修复：
  - 命令分发统一异步护栏：`onCommand` 对 `fn(rest)` 加
    `Promise.resolve().then().catch()`，reject 只表现为聊天区 notice
    （`⚠ /xxx 失败: …`）+ 错误日志行，进程不再退出；
  - 全部命令 `fn` 改为返回 Promise（移除 `void` 包装）让护栏真正接住；
  - `quit()` 全程 try/catch、`/exit` 等不再可能因 quit 自身 reject 脱缰。
  - 新增诊断兜底：进程级 `unhandledRejection` / `uncaughtException` 监听
    （同步写入错误日志）与退出路径诊断（signal / nvim-exit / fatal /
    boot-complete 标记）——此前这类死法在日志中完全无痕。
- **修复：/sessions 列出的旧会话点开提示「未知会话」（跨工作目录打不开）**。
  v0.2.12 的 workspace 分组会话浏览器会列出**所有工作区**的会话，但
  `selectSession` 只允许打开当前 cwd 的历史会话（`historyHeaders` 按 cwd
  过滤）——在非项目目录启动 TUI 时，列表里的旧会话全部「未知会话」。
  现在 `/sessions` 可打开任意工作区的持久会话（新增全量 `historyById` +
  打开前刷新），列表标题也改为从全量历史取；同时 `recordState` 改为记录
  **会话自身的 cwd**（而非启动 shell 的 cwd），跨目录打开的旧会话下次在
  其项目目录启动时可正确自动恢复。真机跨目录恢复验证通过。

## [v0.2.12（2026-09-01）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.2.12)

覆盖提交：
[`1aa27f2`](https://github.com/kovey/dsh-nvim-tui/commit/1aa27f2) ·
[`75efe9c`](https://github.com/kovey/dsh-nvim-tui/commit/75efe9c)

- **全面适配 DeepSeek Harness v0.1.2-alpha.4 + 子代理修改同步到聊天区**。
  alpha.4 的核心变化：父子代理双向通信——`followup`（父→子）与
  `reportFrom`（子→父）合并为通用 `sendMessage(sender, targetId)`（相邻
  Agent 互发，Steer 语义：运行中目标在最近步界接收、空闲目标起新回合），
  消息 source 统一为 `agent-message`；标准子代理提示词指示子代理把结果
  `send_message` 回父代理。基于此：
  - **子代理消息高亮渲染**：父会话收到的子代理消息（`agent-message` /
    `subagent-settled` / `subagent-report` / `coordinator`）不再落入通用
    注入上下文样式——`◇ 子代理 <id> → 本会话` 头部行（DshTuiSubagent 色）
    + 暗色内容行；结算通知折叠为一行摘要行并保留子代理的收尾消息（去重
    首行）。内容行用 `· ` 前缀围栏安全化（绝不匹配 FENCE_RE，杜绝天蓝
    泄漏类回归）。
  - **子代理修改实时同步 + diff**：runner 新增 child→parent 持久路由
    （`childParent`，subagent/start 登记、容量上限 400、随 teardown 清
    空）——子代理会话的 `tool/result` 文件修改 diff 实时渲染进**父聊天区**
    （`✎ 子代理 <provider> <id> 修改 <path> (+n −m)`，meta.diffs 优先、
    工具调用前快照兜底、每 call 每 feed 去重），父代理共享工作区，
    子代理的编辑即刻可见。
  - peer 依赖锚点抬升至 `^0.1.2-alpha.4`，版本 0.2.12；`tsc check` /
    `build` / `smoke`（新增子代理渲染与围栏安全回归）全绿；alpha.4 真机
    e2e 通过。
- **修复：@ 提及菜单不能用导航键选择（只能选中第一项）**。`<Up>/<Down>/
  <C-n>/<C-p>` 此前只检查 / 命令菜单，@ 菜单打开时全部落入历史回退——真实
  会话里有历史时会把已输入的 @token 替换掉并关闭菜单（表现为"只能默认选
  第一个"）。现在四个导航键在任一补全菜单打开时优先路由到菜单（@ 菜单 →
  / 菜单 → 历史），与 / 菜单的键位语义完全一致；@ 菜单窗口同步补上
  「 @ 提及 」标题（与「命令补全」呼应）。冒烟测试新增 C-n/Down/Up/C-p
  四组按键回归断言（含菜单保持打开）。
- **Harness alpha.3 功能对比核查的 A/C 级补全**（对照官方 web profile 完整
  插件树逐项核查）：
  - **A 级·宿主服务装配**：确认 5 个 web-app 独有服务在 nvim-tui 宿主组合
    缺失导致已有功能空转——`message-feedback`（/fb 报"未装配"）、
    `session-reference`（@ 跨会话引用静默失效）、`session-stats`（状态栏
    TTFT/tok-s 永不显示）、`code-runtime-worker-thread`（/preset ptc 挂起）、
    `subagent-model-selection-settings`（子代理模型选择）。UPGRADE.md 增补
    官方装配行清单（profile patch 5 行 insert，依赖全落 dsh-base 已有
    seam）；已写入本机 nvim-tui profile 并真机 e2e 验证（boot 全激活）。
  - **C 级·事件契约补全**：`user/message` 按 `source.kind` 区分渲染——只有
    `kind: 'user'`（或无线索的旧事件）渲染为用户气泡；宿主注入的上下文
    （runtime snapshot、skill-catalog、subagent-report 等——kind 联合可被
    插件扩展，故正向判定而非黑名单）不再冒充用户输入：`notice` 形态折叠
    为一行暗色摘要，其余形态以「· 注入上下文」暗色块呈现；
    `assistant/message.interrupted` 回合末尾追加「⚠ 回合被中断」标记，被
    截断的前缀不再读起来像完整答案。冒烟测试新增两组回归用例（注入上下文
    无 DshTuiUser 着色、中断标记可见）。
  - **B 级结论**：schedule 官方 web 自身 disabled；webhook/ACP/SDK/持久
    PTY/hooks 桥属自动化挂载包，与交互式 TUI 无对应面——均不纳入。

## [v0.2.11（2026-09-01）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.2.11)

覆盖提交：
[`fb82a9c`](https://github.com/kovey/dsh-nvim-tui/commit/fb82a9c) ·
[`9156303`](https://github.com/kovey/dsh-nvim-tui/commit/9156303) ·
[`9ef5111`](https://github.com/kovey/dsh-nvim-tui/commit/9ef5111)

- **修复：diff 上下文行携带围栏标记导致全文染成天蓝**。文件编辑卡片的
  上下文行以 `  ` 前缀原样渲染——此前只收集进语法块而未 `continue`，继续
  落入 markdown 解析；当上下文恰好是代码围栏行（如编辑 README 时围栏本身
  是未变更的上下文 → `  ````）时，`/^\s*```/` 匹配并翻转视图围栏状态，
  之后所有非 diff 内容（助手文本、用户输入、提示行、工具卡片）全部染成
  DshTuiCode 天蓝。现在上下文行与 +/− 行一致：原样输出并跳过 markdown
  解析；冒烟测试新增「围栏标记上下文行不得泄漏代码色」回归用例。
- **全面适配 DeepSeek Harness v0.1.2-alpha.3**：peer 依赖锚点抬升至
  `^0.1.2-alpha.3`（dsh-agent / dsh-llm / dsh-tools）。逐包 diff 核对
  alpha.2 → alpha.3 的 40+ 包：19 个核心包 `lib/` 逐字节相同（纯版本号
  抬升）；dsh-session-projection 的 change feed 改为按 raw view 的
  `Object.is` 变化去重通知（nvim-tui 只读 `stateOf()`，不受影响）；
  dsh-attachment 新增浏览器上传 API `admitPromptContent`（纯增量，用到的
  `saveImage()` 未变）。**结论：零破坏性变化，源码零改动适配**。
  `tsc check` / `build` / `smoke` 全绿；alpha.3 真机 e2e 双通道通过
  （scratch 隔离 profile + 真实 nvim-tui profile，真实模型回复，版本横幅
  0.2.11）。
- **init.lua 按模块拆分（门面化）**：1484 行的 init.lua 收敛为 ~340 行的
  公共门面——只做三件事：转发完整的 M.* API（runner/键位/冒烟测试零改动）、
  编排跨模块意图（submit、cmd_next/cmd_prev 的双菜单路由）、start() 启动
  序列。行为域各归其位：`layout`（窗口/接管/预设）、`input`（文本/高度/边框/
  历史）、`cmd_menu`/`at_menu`（两种输入补全）、`session`（会话 buffer/思考
  面板）、`autocmds`（自愈/归属/插件隔离/启动守卫）、`keymaps`、`rpc`、
  `statusline`、`buffer`（buffer 原语）。依赖图严格单向无环，新增逻辑不再
  需要触碰 init.lua。
- **M._\* 字段惰性别名**：runner/测试内省的 M._cmdWin、M._progress、
  M._sessWin 等全部经元表 __index 惰性解析到 state 同名字段——nil↔value
  迁移和整表替换（S.progress / S.subagentView）都不会让别名过期，并修复了
  拆分中途的别名断链（会话列表/技能浮窗等测试一度读取到过期 nil）。
- **子模块 package.preload 注册**：bridge 原本只为 dsh_tui 根模块预注册
  dofile；现在 init.lua 按自身路径把全部子模块一并注册，用户配置重建
  runtimepath（lazy.nvim）后 require 依旧可用（冒烟测试「rtp reset」覆盖）。
- **顺带修复拆分期悬空引用**：popups 的 SKILL_HINT / dir_entries / 进度条
  extmark 命名空间（M._ns → S.ns）、popup_core 关闭浮窗后的输入焦点恢复
  （input_win → S.input_win）、启动守卫的 chat_buf 悬空全局（改为当前活跃
  会话 buffer）。

## [v0.2.10（2026-09-01）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.2.10)

覆盖提交：
[`42081f4`](https://github.com/kovey/dsh-nvim-tui/commit/42081f4) ·
[`1ed4dda`](https://github.com/kovey/dsh-nvim-tui/commit/1ed4dda)

- **子代理运行状态可视化**：有运行中子代理时聊天状态栏 idle 变为
  `● running ◇N`（鲸鱼 spinner 同步转动）；子代理徽章渲染在 thinking
  槽位——同一套瞬态活动行逻辑，实时计时、永不落盘，主 agent 有思考/
  工具活动时让位；完整思考链仍在 /subagents 查看。

- **任务步骤进度动态渲染**：流式内容尾部的 `- ✅/⏳/⬜ …` 步骤块（含
  标题行）在任一步骤未完成时动态渲染在 thinking 行上方，每版新消息
  原地替换；全部完成后回落到正常位置并随回合落盘，中间版本不进聊天
  记录，重启回放不丢失。

- **窗口归属守护（插件隔离）**：聊天/输入窗口只允许显示自己的 buffer——
  插件（nvim-tree 选文件、:edit、:term）塞入其他 buffer 时，先恢复 TUI
  窗口、再把 buffer 迁到新标签页（焦点跟随）；插件的窗口/浮窗一概不碰。
  顺带根治了 `:edit` 对空输入框的**身份接管**（未命名未修改的输入 buffer
  被原地改名并载入文件内容，导致回车失效、/ @ 补全失效）：检测到身份
  变化即恢复输入面（名字/类型/选项/键位/钩子/b:变量）并把文件在新标签页
  打开；输入框键位缺失时 WinEnter 自愈重挂；启动守卫限定主标签页。

- **死代码清理**：移除未引用的 `dir_move` 与 `WorkspaceEntityLike.
  detachSession` / `WorkspacesService.insertBefore` / `InboxLike.hasPending`。

## [v0.2.9（2026-08-31）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.2.9)

- **修复 v0.2.8 自愈在"崩溃后又发过消息"的会话上失效**。v0.2.8 把合成
  tool/result 追加到日志末尾，但 DeepSeek wire 格式要求 tool 消息**紧跟**
  在 assistant 的 tool_calls 消息之后、中间不得有任何其他消息——崩溃后再
  发过消息的会话（如 php/che-card-repo 的 263 轮长会话）追加位置错位，
  配对仍不成立，400 依旧。v0.2.9 改为按 surface 位置外科修复：
  - assistant 消息位于**历史末尾**：仍补写合成 tool/result（紧跟配对，
    与宿主 interrupted-turn closer 同形；无 tool/call 事件的块用
    `TOOL_NOT_STARTED` 且不带 sourceEventSeqs——崩溃可能发生在它之前的
    调用上）；
  - assistant 消息之后**已有后续消息**：用 surface replace 就地改写该
    assistant 消息（悬空的 tool-call 块换成文字说明，reasoning/健康块
    保留），并把由此失去配对的 tool/result 表面节点替换为普通文字消息
    （v0.2.8 错位的合成结果也一并中和）——不再产生悬空 tool_calls 或
    孤儿 role=tool 消息。
- **验证**：用宿主真实持久化读取器重建 4 个毒化会话（php 263 轮 /
  159k 事件 / 33 事件双 tool-call 块等），按 wire 判定逐条核对：修复前
  全部不通过、修复后全部通过；类型检查 + smoke 通过。

## [v0.2.8（2026-08-31）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.2.8)

- **修复「bash 执行后会话卡死 + 400 insufficient tool messages」**。根因是
  `@deepseek-ai/dsh-tools` 被声明为**普通依赖**：pnpm 安装本插件时把它
  hoist 到 profile 的 `node_modules/@deepseek-ai/dsh-tools`，与宿主自带的
  拷贝形成**两份物理副本**。cordis loader 从 profile 目录解析 bundle
  entry `tools`，于是 `tools` 服务由插件副本构造，而 `dsh-agent-loop`
  （宿主副本）用自己那份 `TOOL_RUNTIME_SCHEDULER` unique symbol 去取
  `ctx.tools[TOOL_RUNTIME_SCHEDULER]` → `undefined` → 工具派发在
  **tool/call 事件已落盘之后**崩于 `Cannot read properties of undefined
  (reading 'prepare')`。该悬空 tool_call 永远没有 tool/result，此后每一
  轮请求重放「带 tool_calls 却没有 tool 消息」的 assistant 消息，被
  DeepSeek API 以 `insufficient tool messages following tool_calls
  message` 永久 400 拒绝——会话毒化、无法自愈（宿主编排层已知问题，社区
  #1337/#1633/#1665/#1677/#1697/#1959 同签名）。
  - `@deepseek-ai/dsh-tools` 改为 **optional peerDependency**（构建期仍以
    devDependency 提供类型）：profile 不再安装第二份拷贝，插件运行期从
    宿主解析 `defineTool`，与 `tools` 服务/agent-loop 保持同一实例；
  - **会话自愈**：打开会话时全量扫描 `tool/call` 无配对 `tool/result`
    的孤儿调用并补写 isError 合成结果（形状对齐宿主的 interrupted-turn
    closer：`TOOL_OUTCOME_UNKNOWN`）；回合以 `reading 'prepare'` 崩溃收尾
    时同步在回合末补写悬空结果（延迟到 turn/end 发布边界外），被毒化的
    旧会话打开即可继续使用，无需重建；
  - 崩溃时在聊天区给出可操作的提示（`pnpm why @deepseek-ai/dsh-tools`
    → `pnpm dedupe`）。
- **验证**：类型检查 + smoke 通过；对用户侧两份毒化会话日志
  （`session-7856853f`、`session-5ed28f79`、`session-03df1039` 等）取证：
  均为 `tool/call bash` → turn/end error `reading 'prepare'` → 后续全部
  400，与修复逻辑一一对应。

## [v0.2.7（2026-08-31）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.2.7)

- **全面适配 DeepSeek Harness v0.1.2-alpha.2**：peer 依赖
  `@deepseek-ai/dsh-agent` / `@deepseek-ai/dsh-llm` 与 `@deepseek-ai/dsh-tools`
  升至 `^0.1.2-alpha.2`（cordis 4.0.2）；逐项核对 0.1.1-rc.2 → 0.1.2-alpha.2
  的 40+ 个包的 API 与事件契约（alpha.1 的 15 项优化 + alpha.2 的
  连接重试/定时计划/`SessionEvent.ignorable` 恢复等改动一并覆盖），
  结论与修复如下：

  - **破坏性变化（3 处已修）**：
    ① `dsh-permission-presets.current(events)` 改为 `current(session)`——
    `/permission` 两处调用改传会话；
    ② `dsh-user-questions` 移除 `registerProvider`，改为 scoped waterfall
    事件 `user-questions/request`——runner 改为在宿主事件上认领请求
    （`next()` 委托、`{answers}` 结算、AbortSignal 中止），删除过时的
    `UserQuestionsService` 接口；
    ③ `dsh-host-plugin-inventory.list()` 改为 async——`/plugins` 补
    `await`。
  - **顺带修复的预存 bug（与版本无关，两版同病）**：
    ① `/compact` 首参传错——真实契约是 `compactNow(agent, signal)`，
    旧代码传 `{session, options}` 导致 `agent.runMaintenance is not a
    function`，压缩永远失败，改传 live agent；
    ② `/permission` 显示预设标签读 `optionOf().label`——真实字段是
    `name`，标签从此生效；
    ③ `/search` 结果读 `h.title/sessionId/id`——真实结构是
    `h.header.id`，改用之；
    ④ `goal/change` 事件里 `roundsStarted` 是 `data` 的兄弟字段而非
    `data.goal` 的成员——状态栏目标进度从此显示真实轮数；
    ⑤ `/todo` 增加 `todos` 整日志投影兜底（dsh-tool-todo 注册的
    `projections.stateOf(session, 'todos')`），恢复会话不带事件重放时
    清单不再丢失。
  - **核实为兼容、无需改动的面**：`createUserMessage`/`defineTool`/
    `installModelSelection` 三处直接编译 API 签名不变；`Agent` 接口
    （session/status/cancel/followup/steer/inbox/options）、`AgentStatus`
    取值、`agent/status`、`subagent/start|end`、`workflow/*`、
    `approval/request` 事件 payload 全部不变（subagent 的 provider/model/
    reasoningEffort 选择加在请求侧而非事件侧）；会话事件
    `turn/*`、`assistant/*`、`tool/call`、`tool/result`（含
    `meta.diffs` 呈现）、`compaction/*`、`goal/change`、`todo/write`、
    `tool-workflow/*` 契约不变（`todo/write` 类型声明迁到
    dsh-tool-todo、`CallId`→`ToolCallId` 品牌改名均不影响运行时）；
    `sessionStats`/`contextBreakdown` 投影形状不变；
    settings/workspace/skill/plan/session-query/session-title/
    message-feedback/session-reference/file-reference/attachment/
    agent-default-model/agent-presets/session-persistence 服务契约不变。
  - **验证**：类型检查 + smoke 通过；scratch 安装
    `@deepseek-ai/dsh@alpha`（0.1.2-alpha.2）真机 e2e 通过（真实模型
    回复正常渲染）。
  - **新增 [UPGRADE.md](./UPGRADE.md) 升级指南**：宿主升级、插件更新、
    profile cordis.patch.yml 修正（删除与 alpha.2 dsh-base 重复的
    storage 三件套行、删除失效的 shipped 预设根）、第三方插件兼容
    （dsh-context 需 ≥ 0.38.5）、scratch 安全试跑与回滚，全部步骤实测。
  - **注意**：宿主需升级到 0.1.2-alpha.2
    （`npm i -g @deepseek-ai/dsh@alpha`）后再更新本插件；peer 范围
    `^0.1.2-alpha.2` 与旧宿主 rc.2 不混用。

## [v0.2.6（2026-08-29）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.2.6)

覆盖提交：
[`272e68d`](https://github.com/kovey/dsh-nvim-tui/commit/272e68d) ·
[`499122a`](https://github.com/kovey/dsh-nvim-tui/commit/499122a) ·
[`b513c61`](https://github.com/kovey/dsh-nvim-tui/commit/b513c61) ·
[`a12f7c3`](https://github.com/kovey/dsh-nvim-tui/commit/a12f7c3) ·
[`9e1725f`](https://github.com/kovey/dsh-nvim-tui/commit/9e1725f) ·
[`9f14b1b`](https://github.com/kovey/dsh-nvim-tui/commit/9f14b1b)

- **TUI 禁用鼠标**：nvim 的插入模式跟随窗口焦点，输入框插入时鼠标点弹窗
  会把插入状态拖进弹窗（且不触发 InsertEnter，事件拦截不可靠）；TUI 本身
  没有任何鼠标功能，直接禁用——start() 关闭 mouse，启动参数 OptionSet
  守卫把 mouse 加入快照名单（懒加载插件改回 `a` 也会被立即拍掉），从
  源头消除整类问题；窗口切换走 `<C-w>`/键盘。

- **diff 块高亮三处修复**：超大单个改动块不再渲染成空块（超限时渲染
  头部并统计真实 +/−，避免 `+0 −0` 空卡片被丢弃、diff 完全消失）；diff
  行组只保留背景色、文字颜色交给语法 token（不再出现行级 fg 与 token
  颜色的同字打架）；语法着色起始行对齐到第一条上下文行（修复前置上下文
  导致 token 整体向下错位——标题行/空行背着上一行的 token）。

- **弹窗标题背景对齐**：浮窗标题（FloatTitle）背景与编辑器背景一致——
  部分主题给标题组纯黑背景，标题条后拖一块黑；前景/加粗保留主题原样。

- **启动 buffer 协作（issue #4）**：takeover 不再于 VimEnter 批次内同步
  删除 startup buffer——删除延迟到批次结束后（vim.schedule），scratch 按
  argv(0) 名字定位（headless 启动时窗口可能显示无名 buffer），并加
  buf_is_valid / bufwinid / 空参数守卫；其他 VimEnter 回调（如 nvim-tree
  自动打开模板读 data.buf）不再抛 E5111。

- **C-c 停止修复**：输入框 `<C-c>` 一直发送 `dsh-abort` 通知，但 runner
  从未注册该分支、通知被静默丢弃；补上分支复用 /stop 同路（运行中
  agent.cancel + 停止提示，空闲时提示无运行回合）。

- **自然语言路由交给大模型**：规则匹配仍负责零延迟快路（斜杠命令、
  模式、精确短语）；**模糊的名词匹配不再擅自执行**——消息带路由提示发给
  agent，并注册宿主工具 `tui_command`（白名单内的 UI/安全命令），由
  大模型判断「执行命令还是正常聊天」后决定调用与否；匹配结果携带
  loose 标记区分快路与模糊。

- **更新说明修正**：git 依赖的 `dsh plugin update` 必须带 `--latest`
  （否则 pnpm 不重新解析分支 HEAD，见 issue #3）；固定版本用
  `add "kovey/dsh-nvim-tui#vX.Y.Z"`（git ref 语法，`@version` 会被
  pnpm 当作别名而报错）。

## [v0.2.5（2026-08-28）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.2.5)

覆盖提交：
[`de45977`](https://github.com/kovey/dsh-nvim-tui/commit/de45977) ·
[`b36a3ef`](https://github.com/kovey/dsh-nvim-tui/commit/b36a3ef) ·
[`012ee41`](https://github.com/kovey/dsh-nvim-tui/commit/012ee41) ·
[`7a477e0`](https://github.com/kovey/dsh-nvim-tui/commit/7a477e0)

- **弹窗背景对齐**：所有浮窗（弹窗/面板/菜单）的边框背景改为与编辑器
  背景一致——多数主题把 NormalFloat 渲染得比 Normal 深，弹窗边框像
  深色框浮在聊天上；现改为扁平的编辑器背景色，换主题自动跟随。

- **diff 样式收敛**：只有真正的 diff 区域（紧跟 `✎ 修改/新增/删除 <路径>
  (+N −M)` 标题之后、尚未闭合的行）才应用 +/− 前景与红绿背景——普通
  内容里以 `- ` / `+ ` 开头的行（markdown 列表、git log 输出等）按普通
  文本渲染，不再被误染成 diff 行；删除为旧面板预留的死角色条目。

- **活动行防堆叠**：瞬态活动行（`·· thinking…`/`🔧 运行中`）不再因下方
  内容变化（如输入即回显的用户气泡）被固化进聊天缓冲——旧活动行总是被
  覆盖，不会再堆出第二条 thinking 记录。

- **输入框加固**：ZZ/ZQ 在输入框失效（不再误关输入框）；输入框被任何
  途径关闭后（:q/插件）自动重建（缓冲改 bufhidden=hide，未发送草稿不丢）；
  窗口间切换（<C-w>↑/↓）保持命令模式不再强拉回 insert；`:sp`/`:vsp`
  在输入框上开出的同缓冲分身在下一拍自动关闭（其余缓冲的分屏不受影响）；
  守卫扩展 ModeChanged（状态栏插件在模式切换时重写不再吞掉边框与提示条）；
  鼠标点击聊天区时插入模式拖带被弹回（聊天区回 normal、输入框恢复
  insert，不打断正在输入的状态）。

- **/todo 命令**：dsh 的待办清单是 agent 专属（todo_write 工具拒绝非
  agent 调用方，官方 Web 同样只读）——`/todo <内容>` 按官方姿势让 agent
  更新清单（保留其余项），`/todo` 无参弹窗展示当前清单（○ 待办 / ◐ 进行中
  / ✓ 完成）；自然语言「添加任务 XX」「待办」直达。

## [v0.2.4（2026-08-27）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.2.4)

覆盖提交：
[`e378590`](https://github.com/kovey/dsh-nvim-tui/commit/e378590) ·
[`45f6c02`](https://github.com/kovey/dsh-nvim-tui/commit/45f6c02) ·
[`6f1faf6`](https://github.com/kovey/dsh-nvim-tui/commit/6f1faf6) ·
[`af63b2d`](https://github.com/kovey/dsh-nvim-tui/commit/af63b2d) ·
[`2fc76da`](https://github.com/kovey/dsh-nvim-tui/commit/2fc76da) ·
[`9c4ebb8`](https://github.com/kovey/dsh-nvim-tui/commit/9c4ebb8)

- **思考面板弹窗化**：`<C-o>` 面板从右侧分屏改为**紧贴右缘的浮动弹窗**
  （复用弹窗样式：圆角边框 + 居中标题「思考与工具记录」+ 底部操作提示
  `C-o 收起面板 · q 关闭`、editor 相对锚点 NE、宽 45% 钳制 30–52 列、
  高度为屏幕的 3/4、zindex 低于菜单/审批）；聊天区保持全宽不再被挤；
  终端缩放自动重锚，接管重建时显式关闭浮层。

- **代码块 markdown 渲染**：聊天区不再原样显示 \`\`\` 围栏标记——开头围栏
  渲染为暗色语言小标（`▸ python`），结尾围栏为空行，代码内容原样高亮
  显示在两者之间（Claude 式）。

- **代码语法高亮**：聊天区的 ```lang 代码块与文件变更 diff 的行内容使用
  **用户自己的 nvim 配置**高亮——treesitter 在隐藏 scratch 缓冲上解析
  （无需窗口、不动聊天布局），捕获名映射到用户配色方案的 @xxx 组
  （@keyword.function/@string/@comment…）；无 treesitter/无对应 parser 时
  保持原有平色，绝不报错；diff 块按 ✎ 标题路径扩展名推断语言
  （含 nvim-treesitter 语法改名映射：php→php_only 等）。
- **diff 块重启保留**：会话恢复/分叉/回退重放历史事件时，按持久化事件
  自带的 meta.diffs 重新生成 ✎ 对比块（重启不再丢失）；按 callId 去重，
  重放与实时事件重叠也不会渲染两次。

- **输入即回显**：发送消息后用户气泡立即渲染进聊天区（不再等宿主的
  user/message 事件回环造成可见卡顿）；按会话 FIFO 去重队列保证事件到达时
  不重复渲染，带图消息不走回显（由事件渲染 📎 标签）。

- **文件变更 diff**：改动文件的工具调用（write/edit 等）在结果行下渲染
  `✎ 新增/修改/删除 <路径> (+N −M)` 高亮块——优先使用工具官方
  presentationMeta 的 `meta.diffs`（精确的 before/after，不受 cwd 影响），
  缺失时回退到工具执行前快照 + 执行后重读；LCS 差异、2 行上下文、40 行
  截断，绿色 `+` / 红色 `-` **始终直接渲染进聊天流**（思考面板保持紧凑
  活动日志）；大文件/二进制跳过。

- **diff 行主题背景色**：`+`/`-` 行整行填充背景色（Claude 式）——前景与
  背景取自主题的 DiffAdd/DiffDelete 高亮组，主题缺背景时按比例混入
  编辑器背景；换主题随 ColorScheme 事件自动重算。

## [v0.2.3（2026-08-27）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.2.3)

覆盖提交：
[`5de7ccd`](https://github.com/kovey/dsh-nvim-tui/commit/5de7ccd) ·
[`0e755b0`](https://github.com/kovey/dsh-nvim-tui/commit/0e755b0) ·
[`65a9770`](https://github.com/kovey/dsh-nvim-tui/commit/65a9770)

- **像素鲸鱼空态 hero**：空态改为「DSH NVIM TUI」大横幅 + 标题 + 16×24
  像素鲸鱼（tianshu-tui 移植，半块字形 ▀▄█ + 逐像素高亮组，左眼眨眼、
  头顶气泡、天空闪光，4 帧循环动画）；状态栏运行中鲸鱼表情循环
  🐳→🫧🐳；`/whale off` 可关（配置 `whaleArt: 'off'`），窗口过小自动隐藏。

- **输入框边框**：输入框加完整边框——winbar 上边 `╭─╮` + statuscolumn
  左边 `│❯` + 右对齐 extmark 右边 `│` + 状态栏底边 `╰ hints ╯`，
  底部提示文字两侧 `─` 补全至边角；`winfixheight` + 行高预算修正消灭
  标签栏闪烁带来的多余空行；视口 topline 复位修复首次换行新行渲染为
  无边框 `~` 行；空输入按 Enter 后底部栏消失 → 按键批次后调度完整
  redraw 补画。

- **弹窗提示嵌入边框**：弹出窗操作提示改用浮动窗口原生 `footer`
  （nvim ≥ 0.10，`footer_pos='left'`）直接嵌进底部边框，与嵌在上边框的
  标题对称；删除窗口下方独立的分离提示栏（弹窗矮一行、终端缩放不再
  漂移），`FloatFooter` 沿用状态栏风格；旧版 nvim 保留分离栏回退。

- **启动与状态栏修复**：`laststatus=2` 恢复（此前误钉 0 导致统计栏与
  提示栏整体消失）；scratch 缓冲接管清除 + `titlestring` 钉为 dsh 消灭
  启动标签闪烁；OptionSet 守卫不再误清输入框 winbar。

- **市场与弹窗**：`/market` 阶段 1+2（目录、搜索、依赖匹配、评分、
  安装进度 + 自动修复）；弹窗统一（底部提示、内容自适应高度、原生
  导航、只读锁定、屏幕居中）；`/plugins` `/subagents` `/help`
  `/workspace` 弹窗化；会话列表过滤；子代理 TTL 清理。

- **自然语言命令更聪明**：新增三级归一化匹配——先原文、再去口语引导词
  （打开/显示/查看/帮我/请/切换到…，中英双语）、再去尾部填充名词
  （面板/页面/窗口/列表/模式/模型…）——`打开帮助面板`→/help、
  `查看会话列表`→/sessions、`切换到 deepseek-chat 模型`→/model；
  同时给无参命令补齐「名词提示」兜底（帮助/会话/模型/主题/设置/插件/
  队列/记忆/目标/计划…），带参命令的捕获在兜底前优先执行。

- **聊天/思考面板只读修复**：聊天出口与思考面板此前可按 `i` 进入插入模式、
  用 `x`/`dd`/`J` 删除/合并内容——现在这些显示缓冲区全部 Nop 编辑键
  （i/a/o/r/s/c/d/x/p/J/~/gu/gU/gi/gI/C-a/C-x 等，仅键位屏蔽；缓冲区保持
  可写以便渲染器经 API 写入）。

- **/help 弹窗化**：全部命令弹窗展示，**按分组排列**（沿用原聊天分组，
  `── 分组 ──` 分隔行）且**组内按命令名字母排序**；sessions 式弹窗
  （标题/底部提示条/原生滚动/居中），Enter 把选中的命令**填入输入框**
  （与命令补全的 Enter 逻辑一致：补全菜单联动、光标到行尾、插入模式，
  二次回车执行），Esc 取消。

## [v0.2.2（2026-08-26）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.2.2)

完整修改日志见 [CHANGELOG](https://github.com/kovey/dsh-nvim-tui/blob/v0.2.2/CHANGELOG.md)。

覆盖提交：
[`3e3cb0c`](https://github.com/kovey/dsh-nvim-tui/commit/3e3cb0c) ·
[`3b9351a`](https://github.com/kovey/dsh-nvim-tui/commit/3b9351a) ·
[`1939f51`](https://github.com/kovey/dsh-nvim-tui/commit/1939f51)

- **依赖升级**：`@deepseek-ai/dsh-agent` / `@deepseek-ai/dsh-llm` peer 依赖
  升至 `^0.1.1-rc.2`（与宿主 dsh 0.1.1-rc.2 对齐，类型/运行时同版本）
  （[`3e3cb0c`](https://github.com/kovey/dsh-nvim-tui/commit/3e3cb0c)）；
- **/sessions 只列项目级会话**：列表只展示 `session-` 前缀的项目级会话，
  子代理子会话（裸 UUID / origin subagent）在 工作区分组、未分组、历史
  三处全部过滤，不再混入
  （[`3b9351a`](https://github.com/kovey/dsh-nvim-tui/commit/3b9351a)）；
- **dsh 0.1.1-rc.2 兼容性自检与修复**：逐项核对宿主 API 与事件契约
  （approval/questions/sessions/subagents/settings/projections/modelSelection/
  全部渲染事件均兼容）；修复两处不兼容——
  ① `compaction/summary.summary` 现为 ContentBlock[]，旧渲染 `.split` 会
  崩溃，改为字符串/块数组双形状渲染；
  ② 0.1.1-rc.2 无 `session.truncate`/`truncateStored`（日志 append-only）：
  `/rewind` 保持守卫降级提示，子代理 TTL 清理改为**列表隐藏不依赖存储截断**
  （台账照常生效，截断仅尽力而为）
  （[`1939f51`](https://github.com/kovey/dsh-nvim-tui/commit/1939f51)）。


## [v0.2.1（2026-08-25）](https://github.com/kovey/dsh-nvim-tui/releases/tag/v0.2.1)

覆盖提交：
[`91ca1c8`](https://github.com/kovey/dsh-nvim-tui/commit/91ca1c8) ·
[`acb38a1`](https://github.com/kovey/dsh-nvim-tui/commit/acb38a1) ·
[`e838214`](https://github.com/kovey/dsh-nvim-tui/commit/e838214) ·
[`b45fae3`](https://github.com/kovey/dsh-nvim-tui/commit/b45fae3) ·
[`7eb34e4`](https://github.com/kovey/dsh-nvim-tui/commit/7eb34e4)

### 插件市场 `/market`（Phase 1 + Phase 2）

- **目录**：awesome-dsh-plugin 精选注册表（2140+ 插件，客户端无关），
  codeload tarball 一次拉全量（stars.json + 逐插件 yaml：名称/分类/双语描述/
  发布 tarball），磁盘缓存（`$DSH_HOME/nvim-tui/market-catalog.json`，TTL 可配，
  离线降级）；
- **列表**：按 GitHub ★ 倒序，`★N ✓ · owner/repo · 描述` 行，`/market <关键词>`
  按名称/描述/分类过滤，`/market refresh` 强制同步；
- **操作**：安装 / 更新 / 卸载走官方 `dsh plugin --profile <p> add|update|remove`
  （pnpm + bundles 调和，多数插件重启生效并如实提示）；卸载二次确认 + 保护
  TUI 自身；`打开 GitHub 页面`；
- **热启停**：已装插件的 loader 条目可停用/启用——写入 profile
  `cordis.patch.yml` 的 `- id: X` + `disabled: true|false` 行（幂等：替换同 id
  旧行、保留无关行），HMR ~1s 重新组合免重启；保护 `nvim-tui-runner` 自身；
- **更新感知**：`↑latest` 标记（npm registry 查最新 vs 已装版本，5 分钟内存
  缓存，link:/URL 依赖自动跳过）+ `/market update-all`（pnpm update 全量）；
- **匹配修正**：目录 url 可能带 `/tree/<branch>/<subdir>` 子路径——`repoRoot()`
  归一 + 安装 spec 取发布 tarball 或仓库根；已装依赖按 名称/目录 url/仓库根
  三路匹配；
- 状态行标记：`✓` 已装启用 / `⊘` 已装停用 / `↑` 有更新；
- **安装前 npm 优先解析（根因修复）**：对无预构建 tarball 的条目，安装前先读
  仓库 package.json（name/version/prepare）并核对 npm registry——有同版本
  发布包则直接装 `name@version`（dshmarket 的 repo-verified 策略）。
  `/market` 安装 dsh-context 实测解析为 `dsh-context@0.31.0`，lib/ 完整落盘。

### 弹窗体系定稿

- **统一形态**：所有弹窗 = 边框功能标题 + 高度贴合内容 + **窗口外底部操作
  提示条**（独立 1 行浮窗、状态栏配色，主窗滚动时始终可见、随主窗移动/缩放
  自动重锚定）+ 普通缓冲区原生导航（`j/k`、`G`、`gg`、`Ctrl-d/u`）；`G` 直达
  最后一条、`Enter` 取光标行；子代理回放窗/`/plugins` 同步对齐（
  [`91ca1c8`](https://github.com/kovey/dsh-nvim-tui/commit/91ca1c8)）；
- **全部弹窗屏幕居中**：共享 `centered_row/col` 公式，垂直居中偏上、水平
  居中；目录选择/子代理回放等动态高度窗口随内容增长保持居中
  （[`acb38a1`](https://github.com/kovey/dsh-nvim-tui/commit/acb38a1)）；
- **只读锁定**：弹窗缓冲区 `modifiable=false` + 编辑键全量 `<Nop>`
  （i/a/o/d/x/…/:）——按 `i` 不再进输入模式、`x`/`dd` 删不动内容，也不抛 E21；
- **审批弹窗新增 `[a] 总是（自动模式）`**：dsh 审批接口只有一次性授权
  （无 allow-always），按 `a` = 本请求放行 + 会话切换审批策略 `never`
  （不再弹窗、需要审批的操作由 dsh 自动拒绝，`/yolo off` 恢复）；同步修正
  `/yolo` 文案（原「全放行」与 dsh 实际 fail-closed 行为相反）。

### 市场安装进度浮窗 + 失败自动修复（智能体行为）

- **进度浮窗**：`dsh plugin` 输出实时滚动进浮窗（日志尾部视图 + 底部进度条
  行），`q/Esc` 可隐藏、后台继续；`update-all` 同用；
- **失败自动修复**：失败输出分类诊断（网络 / 404 / 锁文件 / 缓存权限 /
  git 权限），自动执行对应补救——网络重试、自动换源（npm 发布版 ⇄ Release
  tarball ⇄ 仓库根）、备份 `pnpm-lock.yaml` 重试、换临时 npm 缓存目录重试；
  **装成功但缺入口文件**（dsh-context 事故类）自动卸载改装 npm 发布版/预构建
  tarball 并重新校验；全程写进度窗、尝试次数封顶防死循环
  （[`91ca1c8`](https://github.com/kovey/dsh-nvim-tui/commit/91ca1c8)）。

### 自然语言命令路由

- **全部命令支持自然语言调用**：`src/nlcmd.ts` 意图表（中英双语别名 + 参数
  捕获正则），普通输入命中意图即执行对应斜杠命令，并在会话里回显
  `→ 命令: /xxx 参数`；示例：`会话列表`→/sessions、`切换模型 deepseek-chat`
  →/model、`主题换成 vivid`→/theme、`语言 英文`→/locale en、`记住 xx`
  →/remember、`删除工作区 abc`→/workspace delete、`反馈 up 很好用`→/fb；
- **防误拦截护栏**：问句（？/? 结尾）一律发给智能体；`>`/引号开头强制聊天
  逃生口；>60 字的长文本直接聊天；破坏性命令（清屏/停止/退出/重启/压缩/
  回退）只接受精确短语；`用中文回复我` 这类句式不会被当成模型切换
  （[`b45fae3`](https://github.com/kovey/dsh-nvim-tui/commit/b45fae3)）；
- `/workspace` 改为 sessions 式弹窗（工作区目录 + 目录选择新建 + 重命名/
  删除动作）（[`e838214`](https://github.com/kovey/dsh-nvim-tui/commit/e838214)）。

### 子代理思考链 TTL 清理

- 此前子代理思考链**永久累积**（宿主持久化无 TTL、无删除接口）——现在
  `/subagents` 打开时自动清理：已结束且超过保留期（`config.subagentTtlHours`，
  默认 72h，0 = 关闭）的思考链通过 `sessionPersistence.truncateStored` 截断
  （仅保留首条事件，释放存储），id 记入
  `$DSH_HOME/dsh-nvim-tui-subagent-clean.json` 并从列表隐藏；
- 列表行显示存续时间（`刚刚/5m前/2h前/3d前`）；顶部新增
  `🧹 清理全部已结束思考链（N 条）` 手动清理（二次确认）；运行中的子代理
  不受影响（[`7eb34e4`](https://github.com/kovey/dsh-nvim-tui/commit/7eb34e4)）。

## v0.2.0（2026-08-24）

### 工程形态

- **TypeScript 迁移**：全部源码移入 `src/*.ts`（strict 模式，`tsc` 编译输出
  `lib/*.js` + `.d.ts`，dsh 按 npm 包入口加载编译产物）；新增 `src/types.ts`
  共享类型层（SessionEvent 判别联合 + 宿主服务结构接口）；
- **scripts 转 TS**：`smoke`/`e2e` 测试脚本改为 `.ts`（Node ≥23.6 原生
  type-stripping 直跑，不进发布包）；`engines` 相应提升；
- **工具链**：`npm run build` / `dev`（watch）/ `check`（src+scripts 双
  tsconfig 全量类型检查）；`prepublishOnly` 门禁 = check → build → smoke；
- **i18n**：`src/i18n.ts` 字典化（zh 字面量 → en 查表，未知键回退中文），
  `/locale zh|en` 运行时切换（`config.locale` / `DSH_NVIM_TUI_LOCALE` 兜底）；
  Lua 按键提示保持中文（已知限制）。

### 对齐官方客户端（新增功能）

- **转录渲染**：📋 待办条（`todo/write`，状态栏同步计数）；⋯ 压缩检查点
  （`compaction/summary`：条数 + ≈tokens + 摘要块）；↻ 重试状态行
  （`llm/retry`：次数/上限/∞、倒计时、失败原因）；◈ workflow 转录内嵌套回放
  （`tool-workflow/*`）；JSON 结构化工具结果逐条 itemize；
- **引用与补全**：`@` 补全接入官方 **@session 会话引用**（规范 mention
  `@[标题](dsh-session:…)`，文件在前、会话在后）；skill 条目并入 `/` 补全菜单
  （`/skills:<name>` 直达详情）；
- **Workspace 会话管理**：`/sessions` 重建为工作区分组浏览器（📁 分组 + 未分组
  + 归档隐藏，工作区行内新建/重命名）；新增 `/workspace add|delete`、
  `/archive [id]`；重命名复用「下一条输入即新名称」交互；
- **消息队列**：`/queue` 查看/编辑/删除/清空排队消息（agent inbox 投影），
  状态栏 ⏳ 计数；
- **统计增强**：状态栏新增 TTFT avg / tok/s（官方 sessionStats 投影）、
  ⚙ 运行中 jobs 徽章、`⇢` 子代理寻址指示；新增 `/context` 上下文组成分解
  （≈used/capacity · system/tools/messages · claim 窗口）；
- **设置与清单**：`/settings` 按官方 `SettingsDescriptor` 形状渲染（命名空间 +
  美化打印值 + 用户覆盖星标），浮窗内 `i`/`o` 直接打开 settings.yaml 编辑；
  `/settings set <ns> <key.path> <value>` 类型化写入（热载）；新增 `/plugins`
  宿主插件清单、`/models` 模型/供应商目录；
- **权限与交互**：`/permission` 切换危险全访问预设先弹确认；只读浮窗 `i`/`o`
  改为 Nop（不再弹 E21 原始报错）。

### 修复

- 子代理思考链视图二次打开 E95（缓冲区名冲突）——关闭即清除缓冲；
- 子代理思考链**实时流式输出**（此前想完一次性输出）；
- 多行错误 notice 导致渲染 flush E5108 失效——notice/错误折叠为单行；
- `/models` 与图片发送的 `runtimeCtx.llm` 属性访问需 inject → 改 `get('llm')`；
- 通知分发加 try/catch 兜底（单个命令异常不再杀死整个 dsh）；
- headless dump 引用已删除的 `sessionsBuf` → 改用内存会话列表；
- `/settings set` 臆想命名空间 `local` → 显式 `<ns>` 三段语法；
- `/models` 臆想 provider 形状 → 真实 `{id, name}` + 可配置 provider 目录；
- Markdown 表格整表统一加粗（消除 `│`/`─`/转角字体渲染粗细不一）。

## v0.1.0（2026-08）

初始版本：Neovim 风格 TUI（双窗布局、流式渲染、状态栏、会话管理、审批/提问
浮窗、多模态识图、斜杠命令 40+），里程碑 M0–M7 全部完成（见早期 REQUIREMENTS
基线）。
