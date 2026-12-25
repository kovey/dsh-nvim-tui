# 升级指南

本文件按"宿主版本轴"记录升级步骤与注意事项。**先读与你自己相关的那一段**：

> ## ⚠️ v0.4.2 / v0.4.3 存在崩溃级回归，请升级到 v0.4.4
>
> 那两版的终端通知（OSC 9 / 777）在**非 TTY** 场景会把转义序列写进输出流：
> 终端显示乱码，且终端对序列的设备属性应答无人读取，滞留字节污染 nvim RPC 流，
> 表现为**会话跑一会儿就异常退出**（日志里可能是 `nvim_buf_set_lines:
> 'replacement string' item contains newlines` 或 `write EPIPE`）。
> v0.4.4 增加了 `stdout_is_tty()` 守卫（只覆盖非 TTY 场景）；**v0.4.5 起该功能
> 与 `/bell` 命令已整体移除** —— 插件所在 nvim 为 `--embed`，其 stdout 是 RPC
> socket，从 Lua 侧没有任何通道能到达终端。

> **git/tag 依赖怎么升级（实测结论，2026-09-16）**：`pnpm update` 与
> `update --latest` **都不会**推进 `github:owner/repo#tag` —— `--latest` 只重写
> npm semver 范围，不改 git ref。唯一有效的是**用 `add` 带新 ref 重写**：
> `dsh plugin --profile <p> add "owner/repo#vX.Y.Z"`（TUI 内：
> `/plugin update owner/repo#vX.Y.Z`）。`update` 只对 npm 依赖有意义。

| 你的现状 | 读这一节 |
|---|---|
| nvim-tui v0.7.1（宿主 0.3.0-rc.3） | [v0.7.1 → v0.7.2（5 项 TUI 缺口 + rc.5 真机修复；宿主不变）](#v071--v0725-项-tui-缺口--rc5-真机修复宿主不变) |
| nvim-tui v0.7.0（宿主 0.3.0-rc.1） | [v0.7.0 → v0.7.1（dsh 0.3.0-rc.3 适配；宿主锚点前移）](#v070--v071dsh-030-rc3-适配宿主锚点前移) |
| nvim-tui v0.6.11（宿主 0.2.2-rc.4） | [v0.6.11 → v0.7.0（dsh 0.3.0-rc.1 适配；宿主锚点前移）](#v0611--v070dsh-030-rc1-适配宿主锚点前移) |
| nvim-tui v0.6.10（宿主 0.2.2-rc.4） | [v0.6.10 → v0.6.11（approval 多行 reason / unavailable 修复；宿主不变）](#v0610--v0611approval-多行-reason--unavailable-修复宿主不变) |
| nvim-tui v0.6.9（宿主 0.2.2-rc.4） | [v0.6.9 → v0.6.10（feed 生命周期修复；宿主不变）](#v069--v0610feed-生命周期修复宿主不变) |
| nvim-tui v0.6.8（宿主 0.2.2-rc.4） | [v0.6.8 → v0.6.9（pi-ai 嵌套 models 修复；宿主不变）](#v068--v069pi-ai-嵌套-models-修复宿主不变) |
| nvim-tui v0.6.7（宿主 0.2.2-rc.1 / rc.2） | [v0.6.7 → v0.6.8（dsh 0.2.2-rc.4 适配；宿主锚点前移）](#v067--v068dsh-022-rc4-适配宿主锚点前移) |
| nvim-tui v0.6.6（宿主 0.2.2-rc.1） | [v0.6.6 → v0.6.7（/subagents 多行 label 不弹 picker 修复；宿主不变）](#v066--v067subagents-多行-label-不弹-picker-修复宿主不变) |
| nvim-tui v0.6.5（宿主 0.2.2-rc.1） | [v0.6.5 → v0.6.6（/subagents 空 catalog 兜底；宿主不变）](#v065--v066subagents-空-catalog-兜底宿主不变) |
| nvim-tui v0.6.4（宿主 0.2.2-rc.1） | [v0.6.4 → v0.6.5（工程标准化与 npm test/lint；宿主不变）](#v064--v065工程标准化与-npm-testlint宿主不变) |
| nvim-tui v0.6.3（宿主 0.2.2-rc.1） | [v0.6.3 → v0.6.4（`always` 改为自动允许；宿主不变）](#v063--v064always-改为自动允许宿主不变) |
| nvim-tui v0.6.2（宿主 0.2.2-rc.1） | [v0.6.2 → v0.6.3（审批浮窗替换修复；宿主不变）](#v062--v063审批浮窗替换修复宿主不变) |
| nvim-tui v0.6.1（宿主 0.2.2-rc.1） | [v0.6.1 → v0.6.2（审批接缝 approval.pick；宿主不变）](#v061--v062审批接缝-approvalpick宿主不变) |
| nvim-tui v0.6.0（宿主 0.2.2-rc.1） | [v0.6.0 → v0.6.1（TUI 新功能；宿主不变）](#v060--v061tui-新功能宿主不变) |
| nvim-tui v0.5.2（宿主 0.2.1-rc.4） | [v0.5.2 → v0.6.0（**宿主 0.2.1-rc.4 → 0.2.2-rc.1**；Agent.model/投影/工具适配）](#v052--v060宿主-021-rc4--022-rc1agentmodel投影工具适配) |
| nvim-tui v0.5.1（宿主 0.2.1-rc.4） | [v0.5.1 → v0.5.2（schedule 修复；宿主不变）](#v051--v052schedule-修复宿主不变) |
| nvim-tui v0.5.0（宿主 0.2.1-rc.2） | [v0.5.0 → v0.5.1（宿主前移 rc.2 → rc.4；零代码改动）](#v050--v051宿主前移-rc2--rc4零代码改动) |
| nvim-tui v0.4.14（宿主 0.2.1-rc.2） | [v0.4.14 → v0.5.0（功能批次，宿主不变；零破坏）](#v0414--v050功能批次宿主不变零破坏) |
| nvim-tui v0.4.12（宿主 0.2.0-rc.2） | [v0.4.12 → v0.4.14（**宿主 0.2.0-rc.2 → 0.2.1-rc.2**；新增 /cwd；兼容判定改 engines.dsh）](#v0412--v0414宿主-020-rc2--021-rc2新增-cwd兼容判定改-enginesdsh) |
| nvim-tui v0.4.11（宿主 0.2.0-rc.2） | [v0.4.11 → v0.4.12（功能与修复，**宿主不变**；零破坏）](#v0411--v0412功能与修复宿主不变零破坏) |
| nvim-tui v0.4.10（宿主 0.2.0-rc.2） | [v0.4.10 → v0.4.11（功能新增，**宿主不变**；零破坏）](#v0410--v0411功能新增宿主不変零破坏) |
| nvim-tui v0.4.9（宿主 0.2.0-rc.1） | [v0.4.9 → v0.4.10（**宿主 0.2.0-rc.1 → 0.2.0-rc.2**，锚点前移）](#v049--v0410宿主-020-rc1--020-rc2) |
| nvim-tui v0.4.8（宿主 0.1.7-rc.2） | [v0.4.8 → v0.4.9（**宿主 0.1.7-rc.2 → 0.2.0-rc.1**，锚点前移）](#v048--v049宿主-017-rc2--020-rc1) |
| nvim-tui v0.4.7（宿主 0.1.7-rc.1） | [v0.4.7 → v0.4.8（**宿主 0.1.7-rc.1 → 0.1.7-rc.2**，锚点前移）](#v047--v048宿主-017-rc1--017-rc2) |
| nvim-tui v0.4.6（宿主 0.1.5-rc.2） | [v0.4.6 → v0.4.7（**宿主 0.1.5-rc.2 → 0.1.7-rc.1**，含破坏性适配）](#v046--v047宿主-015-rc2--017-rc1) |
| nvim-tui v0.4.5（宿主 0.1.5-rc.2） | [v0.4.5 → v0.4.6（发布物修正 + 门禁加固，零破坏）](#v045--v046发布物修正--门禁加固零破坏) |
| nvim-tui v0.4.4（宿主 0.1.5-rc.2） | [v0.4.4 → v0.4.5（移除 /bell 与终端通知，零破坏）](#v044--v045移除-bell-与终端通知零破坏) |
| nvim-tui v0.4.3（宿主 0.1.5-rc.2） | [v0.4.3 → v0.4.4（**崩溃修复**，零破坏）](#v043--v044崩溃修复零破坏) |
| nvim-tui v0.4.2（宿主 0.1.5-rc.2） | [v0.4.2 → v0.4.3（插件升级，零破坏）](#v042--v043插件升级零破坏) |
| nvim-tui v0.4.1（宿主 0.1.5-rc.2） | [v0.4.1 → v0.4.2（插件升级，零破坏）](#v041--v042插件升级零破坏) |
| nvim-tui v0.4.0（宿主 0.1.5-rc.1 或 rc.2） | [v0.4.0 → v0.4.1（插件升级，零破坏）](#v040--v041插件升级零破坏) |
| nvim-tui 已适配 0.1.5（宿主 0.1.5-rc.1） | [宿主 0.1.5-rc.1 → 0.1.5-rc.2（零破坏）](#宿主-015-rc1--015-rc2零破坏) |
| nvim-tui ≤ v0.3.4（宿主 0.1.2-rc.1） | [v0.3.4 → v0.4.0（含宿主 0.1.2-rc.1 → 0.1.5-rc.1）](#v034--v040含宿主-012-rc1--015-rc1) |
| nvim-tui v0.4.0 已升（宿主仍 0.1.2-rc.1） | 同上（宿主段落必读：peer 锚点已改为 `^0.1.5-rc.1`） |
| 仅升级宿主 dsh（插件版本不变） | 见下方历史小节 |

---

## v0.7.1 → v0.7.2（5 项 TUI 缺口 + rc.5 真机修复；宿主不变）

> **结论先行**：宿主与 Node 都不变（`engines.dsh` / `engines.node` 不动）；本版无破坏性变更，
> 收口 5 项 TUI 缺口并合入 rc.5 真机修复：`/worktree enter|exit|--fetch` 与 `/changes` 本地
> git 操作、`@` 插件引用补全；`/import deepseek` 账号导入、子代理 `/model`、
> `/mcp login|logout|import`；官方账号浏览器登录 + 默认模型官方逻辑 + `/models` 动态目录；
> `/sessions current` 仅当前项目会话（既有 `/sessions` 默认 `hide`、`all`、`only` 的归档筛选
> 语义**完全不变**）；以及 bundle patch 默认挂载 `worktrees` / `mcpManager` / `connectors`。
> 本版以 **v0.7.2** 发布，版本号已统一：`package.json`、`package-lock.json`、
> `src/kernel/app.ts` 的 `BUILD_VERSION` 均为 `0.7.2`（Node 24.22.3
> `npm version 0.7.2 --no-git-tag-version`）。
>
> **验证边界（如实说明）**：rc.5 真实 `nvim-tui` profile 等价副本上验证了服务装配、headless
> 启动 exit 0 与真实 TUI 会话的命令级 E2E（`/worktree new|list|exit`、`/changes stage|commit`、
> `/mcp import` 扫描候选、`/mcp login|logout` 不存在 server 报错、`/import deepseek` 无工作区
> 提示、`@` 插件候选菜单，见 `node_modules/.probe-030rc3/rc5-verify/cmd-e2e/report.json`）；
> **未验证**：真实 DeepSeek 账号导出导入、MCP OAuth 授权成功、Codex / Claude 配置真正导入、
> 子代理 `/model` 命令级 E2E、`/worktree --fetch` 与 `/changes unstage|discard` 真机执行、
> 真实模型对话与真实浏览器账号登录（各节另有说明）。

### 你需要做什么

- **无需迁移**：升级插件即可（发布后 `dsh plugin --profile <name> add "kovey/dsh-nvim-tui#<新 tag>"`）。
- **只看当前项目会话**：运行 `/sessions current`（大小写不敏感，中文别名 `当前项目`）；或在
  浏览器里对 `🔎 筛选：…（Enter 切换）` 行按 Enter 循环
  `hide → all → only → current → hide`（切换后自动重开浏览器）。
- **筛选行现在始终显示**：以前只在存在已归档会话时出现；现在没有归档的仓库也能切到 `current`
  （也仍能看到 `hide` / `all` / `only` 的标签变化）。
- **当前项目口径**：`activeSessionCwd(app)`——活跃会话的 `workingDirectory` 服务值，回退
  `session.header.cwd`，无活跃会话回退 `process.cwd()`。cwd 经 `realpathSync` 规范化后比较
  （路径不存在时回退 `path.resolve`），符号链接与相对路径按同一项目处理；没有 cwd 的会话
  不会出现在 `current` 视图里。
- **来源全覆盖**：工作区分组（仅匹配路径的工作区项；所有工作区的会话 id 仍全量计入防重复）、
  未分组 live（`header.cwd`）、`historyHeaders`（`h.cwd`）、`historyById` 其他目录行
  （`h.cwd`）以及「未分组」子选择器都按同一 cwd 匹配；其他项目会话不会泄漏、同一会话不重复
  显示。

### /worktree list 浮窗修复（本版修复）

- **无需迁移**。`/worktree list` 旧实现把每个 worktree 的 branch/path 与 base/repositoryRoot
  拼成一个含 `\n` 的字符串作为 `show_lines_float` 的单个条目，而 `nvim_buf_set_lines` 拒绝
  含换行的条目（`'replacement string' item contains newlines`），真实 nvim 上整个浮窗打不开。
  现在每个 worktree 拆成两条（branch/path 一条、base/repositoryRoot 一条）；rc.5 真实
  profile 的命令级 E2E 已确认浮窗正常打开并可 `Esc`/`q` 关闭。

### 默认挂载 worktrees / mcpManager / connectors（本版变更）

> **结论先行**：宿主与 Node 版本要求不变（`engines.dsh` / `engines.node` 不动）。
> `cordis.patch.yml` 默认新增三行（id 统一 `nvim-tui-` 前缀，避免与官方 `dsh-web-app`
> 的 `mcp-manager` / `client-ui-connectors` 等行冲突）：
>
> - `nvim-tui-worktrees` → `@deepseek-ai/dsh-experimental-worktree`（`worktrees` 服务）
> - `nvim-tui-mcp-manager` → `@deepseek-ai/dsh-mcp-manager`（`config.servers: {}`）
> - `nvim-tui-connectors` → `@deepseek-ai/dsh-client-ui-connectors`（`connectors` 服务）
>
> `package.json` 增加三者 peer（`>=0.3.0-rc.3 <0.4.0`）与 devDependency `0.3.0-rc.3`，
> `package-lock.json` 用 Node 24.22.3 `npm install --package-lock-only --ignore-scripts
> --no-audit --no-fund` 更新（未 `npm ci`）。

- **需要做什么**：升级到包含本改动的插件版本并重启 dsh（让 bundle patch 的新行进入组合）。
  若你之前按旧版指南在 profile 的 `cordis.patch.yml` 手工添加了 `id: mcp-manager` /
  `id: connectors` 行，请先删掉这两行（bundle 已默认挂载同一服务，不要重复插入同服务行）；
  若 profile 自己定义了 `nvim-tui-worktrees` / `nvim-tui-mcp-manager` /
  `nvim-tui-connectors` 同名 id，同样需要改名或删掉以避免 duplicate id。
- **现在默认可用**：`/worktree new|list|enter|exit|restore|diff`（`worktrees` 服务）、
  `/mcp login|logout|status|probe`（`mcpManager` 服务）、`/mcp import`
  （`connectors` 服务）。缺服务 / 缺方法时命令仍明确提示，不崩溃、不伪造成功。
- **验证边界（如实说明）**：在真实 `nvim-tui` profile 的 rc.5 等价副本
  （`node_modules/.probe-030rc3/rc5-verify`）上验证：`--dump-config` exit 0 且三行进入
  组合；只读服务探针报 `worktrees` / `mcpManager` / `connectors` 均 PRESENT（`create/
  enter/exit`、`startAuthorization/signOut/list`、`scanImports/importServers` 为
  function）；不带 overlay 的 headless 启动 exit 0（`boot-complete` → `quit code=0` →
  `nvim-exit code=0`），stderr 只有既有的 `dsh-chat-interaction@0.2.1` 版本不兼容跳过
  警告，无 failed activation。真实 TUI 会话的命令级 E2E（`cmd-e2e/report.json`）另跑通：
  `/worktree new|list|exit`、`/changes stage|commit`、`/mcp import` 扫描候选（picker 后
  取消，profile 文件未变）、`/mcp login|logout` 不存在 server 报错、`/import deepseek`
  无工作区提示与 `@` 插件候选菜单（20 个插件）。**未验证**：真实 DeepSeek 账号导出导入
  （真实账号/工作区）、MCP OAuth 授权**成功**（`startAuthorization` 只验证方法存在与报错
  路径）、Codex / Claude 配置真正导入（真机只看到扫描候选）、子代理 `/model` 命令级 E2E。

### 官方账号浏览器登录与默认模型（本版新增）

> **结论先行**：宿主与 Node 版本不变（`engines.dsh` / `engines.node` 不动）。TUI bundle
> patch 现在挂载 `@deepseek-ai/dsh-host-webserver`（`nvim-tui-oauth-callback` 行，
> `host: 127.0.0.1`、`port: 0`），让官方 `dsh-deepseek-account` 的 `/oauth/callback`
> 路由有 loopback 回调服务器；`package.json` 增加 peer
> `@deepseek-ai/dsh-host-webserver >=0.3.0-rc.1 <0.4.0` 与 devDependency `0.3.0-rc.3`。
> 升级插件后重新加载 profile 即可生效（宿主 dsh ≥0.3.0-rc.1 已自带该包，无需额外安装）。

- **需要做什么**：升级到包含本改动的插件版本并重启 dsh（让 bundle patch 的新行进入组合）。
  若你的 profile 覆盖了 bundle patch 或手工维护了 `cordis.patch.yml`，确认其中没有与
  `nvim-tui-oauth-callback` 冲突的 webserver 行；自定义 profile 若已经挂载自己的
  `webServer`，`/account login` 会直接使用它返回的 `getOrigin()`。
- **`/account login` 行为**：`callbackOrigin` 改为 `webServer.getOrigin()`（不再自行
  预留端口）；继续显示 / 打开 `authorizeUrl`，新增 SSH loopback 端口转发提示；失败 / 取消 /
  过期 / 超时都有明确 notice；无 `webServer` 时给出明确提示而不崩溃；不读取 / 输出 / 记录
  账号 token，也不读写 `.credentials.yaml`。
- **登录后的默认模型**：登录成功后按官方 `initializeDefaultModel` 等价逻辑初始化默认模型
  （`src/commands/commands/account-default-model.ts`）：任一非 `deepseek-account` 可配置
  provider 的 `apiKeyEnv` 已配置（`settings.describe({ redactSecrets: true })` +
  `provider.settingsPath` + `credentials.describe(ref).configured`）则保留当前默认；否则
  取 `llm.listModels('deepseek-account')` 第一个模型保存到 `agentDefaultModel`；已保存的
  account 模型仍在列表中则保留模型与 `reasoningEffort`；空目录 / 抛错 / 凭据服务缺失不覆盖
  且不崩溃。
- **`/models` 与 `/model`**：对 `deepseek-account` 使用 `llm.listModels` 动态目录展示与
  校验；静态 provider 的 `configuredModels` 行为不变。
- **验证边界（如实说明）**：smoke 用 fake `webServer` / `deepseekAccount` / `settings` /
  `credentials` / `llm` / `agentDefaultModel` 覆盖 callbackOrigin、无 webServer 降级、
  登录成功默认模型切换、第三方 API Key 阻止切换、已保存 account 模型与 reasoningEffort
  保留、动态目录展示 / 校验、空目录与抛错降级、静态 provider 回归；**没有**自动化运行
  真实浏览器 OAuth 登录，也没有在真实宿主上做端到端账号登录（需手工 `/account login`
  验证，SSH 场景需自行转发 loopback 端口，详见
  [docs/ACCOUNT-LOGIN.md](./docs/ACCOUNT-LOGIN.md)）。
- **锁文件**：只用 Node 24.22.3 跑 `npm install --package-lock-only` 更新
  `package-lock.json`（新增 `dsh-host-webserver` 及其传递依赖压缩相关条目）；未使用
  `npm ci`。

### /worktree enter/exit/--fetch、/changes 本地 git 操作、@ 插件引用（本版新增）

- **无需迁移**：宿主与 Node 版本要求不变，纯 TUI 功能新增。
- **`/worktree`**：新增 `enter <名称>` 与 `exit`（调宿主 `worktrees.enter` /
  `worktrees.exit`），`new <名称> [起点] [--fetch]` 把 `--fetch` 传给
  `worktrees.create({ name, from, fetch: true })`（`--fetch` 必须带起点
  `refs/remotes/<remote>/<branch>`）。旧宿主没有 `enter`/`exit` 方法时给出明确提示，
  不崩溃；usage 与参数补全同步更新。
- **`/changes` 本地 git 操作**：`stage <路径...>` / `unstage <路径...>` /
  `commit <信息>`（只提交已暂存内容，不自动 `add`）/ `discard <路径...>`；全部在活动
  会话 cwd 上用 `git -C <cwd>` 执行（无 shell、30s 超时）。`discard` 会先弹确认框，
  取消时不执行任何 git 操作；git 失败 / 非 git 仓库 / 无活跃会话都有明确 notice。
  无子命令时原查看行为不变。
- **`@` 插件引用**：`@` 补全在文件与 `@session` 之后列出 `pluginInventory` 的已安装
  插件（按 `moduleName` 去重，label 取 `entryId` 回退 `moduleName`，按输入 query 过滤），
  选中插入 canonical mention `@[label](dsh-plugin:<package>)`（label 转义 `\` 与方括号），
  可被宿主 plugin-reference 展开；inventory 缺失 / 空 / 抛错时不影响文件与 `@session`
  补全。
- **验证边界**：smoke 用 fake 服务与临时 git 仓库覆盖上述行为；rc.5 真实 profile 的命令级
  E2E 已验证 `/worktree new|list|exit`（浮窗分行显示）、`/changes stage|commit` 与 `@` 插件
  候选菜单（见 `node_modules/.probe-030rc3/rc5-verify/cmd-e2e/report.json`）。**没有**在真机
  rc.1/rc.3 宿主上跑能力级 E2E；`/worktree --fetch`、`/changes unstage|discard` 真机执行与
  插件引用展开后的宿主展开结果仍只有 smoke / 结构化桩。

### DeepSeek 导入、子代理 `/model`、MCP 登录/导入（本版新增）

- **无需迁移**：宿主与 Node 版本要求不变（`engines.dsh` / `engines.node` 不动）。
  `cordis.patch.yml` 新增两行（复用已有 loopback `webServer` 行）：
  - `connection` → `@deepseek-ai/dsh-client-connection`
  - `deepseek-chat-import` → `@deepseek-ai/dsh-deepseek-chat-import`
    （`stagingDirectory: !!js dshHomePath('cache', 'deepseek-chat-import')`）

  `package.json` 增加两条 peer（`>=0.3.0-rc.3 <0.4.0`）与 devDependency `0.3.0-rc.3`，
  `package-lock.json` 用 Node 24.22.3 `npm install --package-lock-only --ignore-scripts
  --no-audit --no-fund` 更新（未 `npm ci`）。**若你的 profile 自己已经写了
  `id: connection` 或 `id: deepseek-chat-import` 行**，bundle 层与 profile 层同 id 会冲突
  （loader 拒绝 duplicate id）：升级前删掉自己的重复行（或在 profile 里按 id 覆盖 config，
  不要再 `insert`）。
- **`/import deepseek` 的前置**：命令需要宿主同时装配 `deepseekChatImport` +
  `connection` + `workspaceRegistry`（`dsh-base` + 本 bundle patch 提供前两者；
  `workspaceRegistry` 由 `@deepseek-ai/dsh-workspace` 提供，最小 profile 不自带，标准
  `nvim-tui` profile 已由 patch 挂载 `workspace` 行）。缺任一时命令给明确 notice，不崩溃、
  不伪造导入结果。流程：选择工作区（当前工作区标 `（当前）`）→ 经
  `connection.createSharedFetchHandler('/api')` + `browserPeer` POST
  `/api/deepseek-chat-import/account` → 显示 NDJSON `export/download/progress/outcome`
  进度与结果 → 刷新 `/sessions`。`ok:false` / HTTP 失败 / 无 outcome / 超时都显示失败
  原因且不显示成功；未登录账号等由宿主返回 `signed-out` 等原因。
- **子代理对话 `/model`**：在 `/subagents` 对话窗输入 `/model <provider/model>
  [reasoningEffort]` 时，文本不发给子代理，改为调 rc.3
  `subagents.selectModelByUser({childSessionId, provider, model, …reasoningEffort?},
  signal)`；旧宿主缺该方法时回退 `selectModel(childId, selection, {kind:'user'}, signal)`。
  成功/错误显示在子代理聊天 feed；普通消息发送、child/parent 路由与乐观回显不变。
- **MCP `/mcp login|logout|import`**：`login <server>` 调
  `mcpManager.startAuthorization(name)`，打印 `authorizationUrl` + 阶段（`starting`
  时最多等 8s，通过 `list()` 的 `authorization` 轮询；`/mcp status` 也显示阶段/URL/错误）；
  `logout <server>` 调 `signOut(name)`；`import` 需要 `connectors` 服务，用
  `scanImports()` 展示 Codex / Claude Code 候选并用 `importServers([{id, digest}])` 导入，
  逐项显示 imported / skipped / failed。
- **MCP 服务挂载（本版起默认写入 TUI bundle patch）**：`mcpManager` 与 `connectors`
  现由 TUI bundle patch 的三行默认提供（`nvim-tui-mcp-manager` /
  `nvim-tui-connectors`，另加 `nvim-tui-worktrees`，见上方「默认挂载 worktrees /
  mcpManager / connectors」）。旧版指南要求手工添加的 profile 行（`id: mcp-manager` /
  `id: connectors`）请删除，不要与默认行重复。缺 `mcpManager` / `startAuthorization` /
  `signOut` / `connectors` / `scanImports` / `importServers` 时命令均有明确提示，不崩溃、
  不伪造授权或导入成功。
- **验证边界**：smoke（`scripts/smoke-mcp.ts` / `scripts/smoke-import.ts` 由
  `scripts/smoke.ts` 调用）用 fake 服务覆盖导入成功/失败/超时/中断/缺服务/取消、授权 URL
  与轮询、导入候选/阻止项/imported/skipped/failed、legacy selectModel 等；rc.5 真实 profile
  的命令级 E2E 验证了 `/mcp import` 扫描候选（Codex 1 + Claude Code 3，picker 后取消）、
  `/mcp login|logout` 不存在 server 报错与 `/import deepseek` 无工作区提示。
  **没有**运行真实 DeepSeek 账号导出导入 E2E、真实 MCP OAuth 授权**成功**、真实
  Codex/Claude 配置导入执行，或子代理 `/model` 的命令级 E2E（均只有 fake/结构化验证）。
  rc.3 隔离 profile 只验证了 bundle patch 行可加载、服务就绪与 headless 启动 exit 0；
  rc.5 真实 profile 等价副本的三服务 PRESENT 与 headless 启动见上方「默认挂载」小节。

---

## v0.7.0 → v0.7.1（dsh 0.3.0-rc.3 适配；宿主锚点前移）

> **结论先行**：宿主动作是「可选升级到 **dsh `0.3.0-rc.3`**」：`devDependencies` 的 14 个
> `@deepseek-ai/dsh-*` 钉 `0.3.0-rc.3`、`@deepseek-ai/cordis` 对齐 rc.3 实际依赖 `~4.2.1`
> （共 15 个 `@deepseek-ai/*`）；
> `peerDependencies` 与 `engines.dsh` **保持 `>=0.3.0-rc.1 <0.4.0`**（同时兼容 rc.1 与 rc.3
> 宿主，仍在用 rc.1 的用户不必被强迫升级），`engines.node` 不变 `^24.22.3 || >=26.13.1`
> （与 rc.3 dsh 的 `engines` 逐字一致）。rc.1 → rc.3 对 TUI 消费面**没有 breaking**：14 个
> `@deepseek-ai/dsh-*` + `cordis`（15 个 `@deepseek-ai/*`）中 13 个 `lib/`（含 `lib/types/`）
> 与 rc.1 逐字节一致（12 个 `dsh-*` + `cordis` 4.2.0 → 4.2.1），`dsh-tools` 与
> `dsh-session-projection` 只有注释改动——
> **rc.1 → rc.3 的 API 适配零代码改动**（本版唯一的新功能改动是接入 rc.3 的
> user-questions 阻塞超时 UI，见下）。rc.3 的可见新功能主要是 **Web / Desktop 的 CUA（电脑操作）默认启用**
> （`dsh-cua-bundle` 退役、折进 Web 组合 `dsh-web-app` 的 `cua.patch.yml`，`ui-cua` 的
> `enabled` 默认 true）：CUA 的实时预览、窗口边框 / 虚拟指针动画、应用授权倒计时
> （`approvalTimeoutMs`）与 Plugins → Computer use 设置页都是 Web / Desktop / 原生 overlay
> 面，**TUI 不支持也不伪装**；CUA 的工具本体（`cua` / `cua_run_code`）是普通工具调用，走 TUI
> 通用工具卡。rc.3 新增的 `dsh-user-questions` 超时面 TUI 两条路径都已接入：
> **blocking**（`timeout.id` + `watchTimeout` / `holdTimeout`）：**带 `timeout.id` 且带
> `agent`（能 watch）** 的提问显示 `超时倒计时: m:ss` 与 `[h] 保持`，按 `h` 调 `holdTimeout`
> 并显示「已保持（不会超时）」，超时到期 / 请求 abort 时 runner 先静默关闭浮窗
> （`questions_close_silent`）再推进队列；**timed**（`wait: { callId, timed: true }` +
> `attachWait`）：`ask_user_question` 带 `timeout>0` 的前台等待走 `attachWait` claim 流
> （打开即暂停宿主 deadline），首帧 `{ remainingMs }` 驱动同一倒计时，按 `h` 保持 claim 并停止
> 倒计时，倒计时到 0 时释放 claim（abort 流）让宿主按自身 deadline 结算 pending 并静默关闭
> 浮窗（显示 `等待超时…`，不留 `0:00`）；无 `timeout` / `wait` 的旧请求完全不变，无法 watch
> （无 `agent` / 无方法 / 服务缺失）或 timed 的 `attachWait` 缺失 / 抛错 / 无首帧时不显示超时
> UI 与无效的 `[h]` 键位
> （smoke 用 fake 宿主 + 真实队列 ops + headless nvim 覆盖；**没有**在 rc.3 宿主上驱动端到端超时，
> blocking 与 timed 都没有）。
> 隔离前缀的最小 profile
> （`@deepseek-ai/dsh-base@0.3.0-rc.3` + `dsh-nvim-tui` 打包产物，peer 全绑 rc.3 / cordis
> 4.2.1）headless 启动 exit 0，rc.3 path-mapped 类型检查 exit 0；**没有**做真机模型对话，
> 也**没有**在 rc.3 上逐项重跑子代理 / AgentTeam / worktree / MCP 的能力 smoke；完整 profile
> 未在 rc.3 上验证。逐项差异与支持矩阵见 [docs/RC3-ADAPTATION.md](./docs/RC3-ADAPTATION.md)。
> 本版以 **v0.7.1** 发布，版本号已统一：`package.json`、`package-lock.json`、
> `src/kernel/app.ts` 的 `BUILD_VERSION` 均为 `0.7.1`（`npm version 0.7.1 --no-git-tag-version`）；
> 适配与修复内容本身在 bump 前的 `0.7.0` 工作树上完成，隔离 profile 验证产物也由该工作树构建
> （打包产物里的 banner 因此显示 `0.7.0`），功能面与本版一致。

```bash
# 1) Node 保持 24.22.3（或 >=26.13.1）：rc.3 与 rc.1 的 engines.node 相同
node --version

# 2) 升级宿主（显式带版本，别让 latest/next 装成别的 rc）
npm i -g @deepseek-ai/dsh@0.3.0-rc.3
dsh --version   # 期望 0.3.0-rc.3

# 3) 升级插件（git/tag 依赖只能用 add 带新 ref 重写；tag 以实际发布为准）
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.7.1"
dsh --profile <name>
```

### 需要做什么

- **不必换 Node**：rc.3 与 rc.1 的 `engines.node` 都是 `^24.22.3 || >=26.13.1`；范围外的
  Node 仍被 TUI 的启动 guard 拒绝（stderr 含当前版本与 `nvm use 24.22.3`，exit 1）。
- **宿主可选升级到 `0.3.0-rc.3`**：rc.1 宿主仍在 peer / `engines.dsh` 的
  `>=0.3.0-rc.1 <0.4.0` 范围内；TUI 在 rc.1 上做的适配面（`tools.getAll`、
  `getProjectionsFromCache`、`probeFromClient`）在 rc.3 **逐字节一致**，升宿主不会改 TUI 行为。
- **CUA 说明（Web / Desktop 能力，TUI 不提供）**：rc.3 把 `@deepseek-ai/dsh-cua-bundle`
  退役并折进 Web 组合（`dsh-web-app` 的 `cua.patch.yml`，`ui-cua` 的 `enabled` 默认 true）。
  Web / Desktop 的旧 profile 若还列着 `dsh-cua-bundle`，rc.3 的 `dsh-app-boot` 会自动迁移成
  内置 `ui-cua` 行（`config.enabled: true`）—— 那是宿主行为，与 TUI 无关。**最小 TUI profile
  （`dsh-base` + `dsh-nvim-tui`）不挂 `ui-cua`**，因此 TUI 下没有 CUA 运行时、没有 CUA 开关，
  也没有预览 / 指针 / 动画 / 授权倒计时（这些只在 Web / Desktop 客户端与原生 overlay 上存在）。
  CUA 的工具本体（`cua` / `cua_run_code`）是普通工具调用；若你的组合里同时挂了 CUA provider，
  它们会以通用工具卡出现在 TUI 里 —— **这不等于 TUI 支持 CUA 预览 / 指针 / 动画**。
- **user-questions 阻塞超时**：rc.3 宿主在 `ask({ timeoutMs })` 时会给
  `user-questions/request` 下发 `timeout: { id }`，并提供 `watchTimeout` / `holdTimeout`。
  TUI **已接入**：带 `timeout.id` **且带 `agent`**（能 watch）的提问在浮窗第一行显示
  `超时倒计时: m:ss`（按首帧 `remainingMs` 本地递减）并在页脚追加 `[h] 保持`；按 `h` 发
  `dsh-questions-hold` → 调 `holdTimeout(agent, id)`，**只有宿主返回 `true`** 才切到「已保持
  （不会超时）」（返回 `false` 不误报）；回答 / 取消 / 请求 abort 时停止 watcher，**超时到期 /
  请求 abort 取消的是队首时 runner 先调 `questions_close_silent()` 静默关闭浮窗（不发
  answered / cancelled，避免结算下一个队首）再推进队列**；宿主没有 `userQuestions` 服务、
  `watchTimeout` 缺失、请求不带 `agent`（无法 watch）或方法抛错时不设置 timeout 状态——自动
  降级为旧界面（不崩，仍可回答 / 取消，也不显示无法兑现的 `[h]` 提示 / 键位）；`holdTimeout`
  缺失时只显示倒计时不给 `[h]`；**不带 `timeout` 的旧请求形状、显示与键位完全不变**。验证
  边界：smoke 用 fake 宿主服务 + 真实队列 ops + headless nvim 覆盖（`timeout` 帧 → 倒计时行、
  `h` → hold 返回 true / false、abort 停 watcher + 静默关浮窗、服务缺失 / 无 agent 降级、
  正常回答不额外静默关闭、无 timeout 不变），**没有**在真实 rc.3 宿主上驱动
  `ask({ timeoutMs })` 的端到端真机超时；倒计时由 TUI 本地递减（宿主不周期重推）。
- **user-questions timed wait（`wait: { callId, timed: true }` + `attachWait`）**：rc.3 宿主
  对 `ask_user_question` 的 `timeout>0` 前台等待下发 `wait: { callId, timed: true }`（不是
  `timeout.id`），并提供 `attachWait(agent, callId, signal): AsyncIterable<{ remainingMs }>`：
  流打开即 claim（暂停宿主 deadline），首帧是 Host 计算的剩余毫秒，流关闭 / abort 释放 claim
  并恢复宿主 deadline，宿主到期把工具调用结算为 `{ pending: true, callId }`。TUI **已接入**：
  带有效 `wait.callId` + `wait.timed === true` **且带 `agent`** 时打开 attach 流并保持打开，
  首帧 `{ remainingMs }` 后浮窗显示 `超时倒计时: m:ss`（本地每秒递减）；按 `h` **保持 claim**
  （不调 `holdTimeout`、不 abort 流）并停止倒计时 → 「已保持（不会超时）」，回答仍正常返回
  answers；倒计时到 0 且未保持时 Lua 发 `dsh-questions-timeout-expired` → runner abort attach
  流（**释放 claim**）→ 宿主 deadline 到期 → 请求 `signal` abort → `abortQuestions` 走
  `questions_close_silent()` 静默关闭浮窗（浮窗显示 `等待超时…`，不留 `0:00`）；回答 / 取消 /
  请求 signal abort 都会 abort attach 流并清理；`attachWait` 缺失 / 抛错 / 无首帧 / 无 `agent`
  时降级为旧界面（不崩，无无效 `[h]`）；**blocking `timeout.id` 路径与无 `wait` 的旧请求完全
  不变**（blocking 倒计时到 0 不发该通知）。验证边界：smoke 用 fake 宿主服务（含真实 claim
  语义的 attach 流）+ 真实队列 ops + headless nvim 覆盖（attachWait 参数、首帧 0:20 倒计时、
  本地递减、`h` 保持 claim + 回答返回、到期释放 claim + 静默关闭、回答 / 取消 / abort 清理、
  缺失与无首帧降级、blocking 回归），**没有**在真实 rc.3 宿主上驱动 timed 端到端倒计时 /
  到期释放（与 blocking 超时一样，团队自动化 E2E 未跑；用户侧已在真机上手工验证 timed
  超时的倒计时 / 到期行为——那属于用户真机验证，**不是**团队自动 E2E）。
- **锁文件**：只用 Node 24.22.3 跑 `npm install --package-lock-only`；不要用 `npm ci` 去覆盖
  本机 `node_modules`（本轮只更新 lock）。锁内 4 处 `0.3.0-rc.1` 字符串都是 root 的
  `engines.dsh` 与 3 条 `peerDependencies` 范围，不是残留。

## v0.6.11 → v0.7.0（dsh 0.3.0-rc.1 适配；宿主锚点前移）

> **结论先行**：宿主锚点前移 **dsh `0.2.2-rc.4` → `0.3.0-rc.1`**（`peerDependencies` 与
> `engines.dsh` 均为 `>=0.3.0-rc.1 <0.4.0`），**Node 要求提高到
> `^24.22.3 || >=26.13.1`**（与 rc.1 dsh 的 `engines` 逐字一致；旧 Node 不在支持范围），
> TUI 启动时新增 Node 版本 guard：dsh 启动器自己不拒绝旧 Node（Node 24.18 下
> `dsh --version` 仍 exit 0），TUI 在 `apply()` 里检查到低于门槛时向 stderr 输出当前
> 版本与 `nvm use 24.22.3` 提示并 exit 1（`--help` / `--version` 不受影响）；
> `@deepseek-ai/cordis` 对齐 rc.1 实际依赖 `~4.2.0`。TUI 消费面有两处删除性 breaking
> （`tools.schemas`、投影缓存 `cachedSnapshot`）与一处 MCP probe 入口对齐，已适配并保留
> 旧宿主回退；Node 24.22.3 起截断 zstd 帧抛 `Z_BUF_ERROR`，TUI 已归为 torn → `empty`。
> 隔离前缀的最小 profile（`@deepseek-ai/dsh-base@0.3.0-rc.1` + `dsh-nvim-tui` 打包产物，
> peer 全绑 rc.1）在 rc.1 宿主上 headless 启动冷/热各一次 exit 0；**没有**做真机模型对话，
> 也**没有**在 rc.1 上逐项重跑子代理 / AgentTeam / worktree / MCP 的能力真机 smoke；
> 完整 profile 未在 rc.1 上验证。Web / Desktop 专属页面不属 TUI。逐项差异与支持矩阵见
> [docs/RC1-ADAPTATION.md](./docs/RC1-ADAPTATION.md)。本版以 **v0.7.0** 发布，版本号已统一：
> `package.json`、`package-lock.json`、`src/kernel/app.ts` 的 `BUILD_VERSION` 均为 `0.7.0`；
> 适配内容与隔离 profile 验证产物是在 bump 前的 `0.6.11` 工作树上完成的（打包产物里的
> banner 因此显示 `0.6.11`），功能面与本版一致。

```bash
# 1) 升级 Node（24.x 需 >=24.22.3；26.x 需 >=26.13.1；验证在 Node 24.22.3 上完成）
node --version

# 2) 升级宿主（显式带版本，别让 latest/next 装成别的 rc）
npm i -g @deepseek-ai/dsh@0.3.0-rc.1
dsh --version   # 期望 0.3.0-rc.1

# 3) 升级插件（git/tag 依赖只能用 add 带新 ref 重写；tag 以实际发布为准）
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.7.0"
dsh --profile <name>
```

### 需要做什么

- **必须**：Node 达到 `^24.22.3 || >=26.13.1`；宿主升到 `0.3.0-rc.1`；插件升到包含本次
  适配的版本（低于它的版本仍声明 `>=0.2.2-rc.4 <0.3.0`，会被新版 `engines.dsh` / peer
  区间判为不兼容）。TUI 自带启动 guard：Node 不在范围内时启动会直接 exit 1 并提示
  `nvm use 24.22.3`，不会进入宿主；不要把它当成"启动器已拦截"——`dsh --version` 等
  launcher 命令在旧 Node 上仍可能 exit 0。
- **不需要**：改 `cordis.patch.yml` 或重跑数据迁移——session 格式版本在 rc.4 与 rc.1
  都是 4；TUI 两处删除性 breaking 都做了运行时 feature-detect 与回退，但为了拿到 rc.1
  的正确行为应升级插件。
- **rc.1 宿主上的 TUI 行为**：
  - **Node 版本 guard**：`src/kernel/node-version.ts` 按 `^24.22.3 || >=26.13.1` 判定
    （24.x 需 ≥24.22.3、25.x 不支持、26.x 需 ≥26.13.1、27+ 支持）；`apply()` 在
    `--help` / `--version` / 未知参数处理之后、`createApp`/boot 之前检查
    `process.versions.node`，不支持时向 stderr 输出当前版本与 `nvm use 24.22.3` 并以
    exit 1 退出。
  - `/mcp` 工具清单改走 `tools.getAll(scope)`（旧宿主回退 `tools.schemas(agent)`）；
    `/mcp probe` 优先 `mcpManager.probeFromClient(name, signal)`（旧宿主回退
    `probe(name, { signal })`）；两者都缺失时给出提示而不是崩溃。
  - `/sessions` 的持久化标题改走 `sessionProjections.getProjectionsFromCache(header,
    ['title'], { acceptLowerFormatVersion: true })`（旧宿主回退 `cachedSnapshot`，再回退
    `header.title`）。
  - `/fork`、`/worktree`、`/subagents`、`/team` 在 rc.1 的接口形状检查下不需要改调用；
    `sessions.fork()` 已被 rc.1 删除，TUI 不走它（`/fork` 走 `agents.create` + `seed` +
    `inheritedEventCount` + `meta.isSeeded`）。
- **Node 24.22.3 的 zstd 行为变化**：截断的 `session.v3.jsonl.zstd` 现在解压抛
  `Z_BUF_ERROR`（以前返回空 buffer）。`/doctor` 的会话健康检查继续把它报成 torn
  （`empty`）；非 zstd 内容或损坏帧仍是 `unreadable`。如果你有外部脚本自己调用
  `zstdDecompressSync` 检查会话日志，需要把 `Z_BUF_ERROR` 当作 torn 处理。

### 升级后怎么确认

- `dsh --version` → `0.3.0-rc.1`。
- Node 版本 guard：在 Node 24.18 上启动 TUI profile 应以 exit 1 结束，stderr 含当前
  版本（`v24.18.0`）、要求范围 `^24.22.3 || >=26.13.1` 与 `nvm use 24.22.3` 提示；切到
  Node 24.22.3 后 headless 启动 exit 0。（`--help` / `--version` 在 guard 之前处理，
  不受影响。）
- 最小 profile（`@deepseek-ai/dsh-base@0.3.0-rc.1` + `dsh-nvim-tui`）下 headless 启动
  exit 0，dump 有 banner（`dsh-nvim-tui <版本>`）/会话/statusline；错误日志有
  `boot-complete`、`quit code=0`、`nvim-exit code=0`。
- 若用完整 profile 启动失败，先分清是宿主 / 混合 peer：rc.1 宿主 + 旧版插件混装只证明
  launcher 能起；安装 rc.1 时 npm 可能把 `>=0.3.0-rc.1 <0.4.0` 解析成更新的 rc 版并
  覆盖 `dsh-base` 钉住的 rc.1，隔离验证时用 `--legacy-peer-deps`，并核对 profile 的
  `npm ls` 是否全为 rc.1。

### 本版未支持 / 不声称

- 没有做 rc.1 真机模型对话（隔离 `DSH_HOME` 无凭据）；能力级 smoke 是结构化桩，未在
  rc.1 宿主上逐项真机重跑子代理 / AgentTeam / worktree / MCP，完整 profile 也未验证。
- Web / Desktop 专属：代码审阅页、Web 远程（二维码登录 / 私密登录链接 / 浏览器配对）、
  会话状态面板与已读未读、DeepSeek 官网会话导入、语音 / 朗读、Web 插件市场 Discover 页
  （`plugin_market` 工具）、Timeline、`/side` 右侧栏、IM 连接器（飞书 / 企业微信 / 钉钉等）
  与 MCP 连接器 UI、Office 预览（Desktop 原生只读 / Web 侧栏文档预览）、Desktop 更新渠道
  → TUI 不提供入口，不声称支持。
- TUI 的 `/market` 是本地插件管理，不是 Web Discover 页；`@` 补全只覆盖文件与
  `@session`，`@` 插件引用未实现。

---

## v0.6.10 → v0.6.11（approval 多行 reason / unavailable 修复；宿主不变）

> **结论先行**：宿主不变（dsh `0.2.2-rc.4`；Node ≥24.9）。本版只修审批路径的两处展示/语义
> 缺陷：多行 reason 会让审批浮窗**整窗打不开**，而打不开又被记成"用户拒绝"。零破坏：不需要
> 改配置、不需要迁移，命令与键位（y / a / n / Esc）语义不变。

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.6.11"
dsh --profile <name>
```

### 修了什么

- **多行 reason 不再打不开浮窗**：`reason` 是模型生成的文本，可能含 CRLF / LF / CR；而
  `nvim_buf_set_lines` 拒绝任何含换行的条目（`item contains newlines`）。旧实现把整段 reason
  拼成一行 `说明: …`，一个多行 reason 就抛错、整个浮窗失败。`nvim/lua/dsh_tui/popup_core.lua`
  现在先把 `\r\n` / `\r` 规范成 `\n` 再真的分成 buffer 行：首行保留 `说明: `，续行 6 空格
  缩进，尾部空行丢弃，空白 reason 显示 `说明: 无`；超过 24 行（与参数区同一上限）截断并补
  `      …`，决策键位不会滚出屏幕。
- **浮窗失败不再冒充人工拒绝**：`src/commands/index.ts` 的 catch 现在走
  `settleApprovalFloatFailure`（`src/commands/commands/approvals.ts`），settle `unavailable`
  并提示"本次审批不可用（未由人决定）"。`unavailable` 是 dsh-user-approval 自己的 fail-closed
  词汇——"没有展示过 UI、没有人决定"，因此宿主审计与决策日志不会把它读成"用户说了 no"。
  队列感知的 settle 与 `approvalReq === req` 守卫保留，失败后下一个审批请求照常推进。
- `/approvals` 历史对 `unavailable` 用中性 `·`（不是 `✗`），记录内容就是 `unavailable`。
- `scripts/smoke.ts` 固定住这些行为：CRLF/LF 三行 reason 的逐行断言（无换行残留）、空
  reason、40 行病态 reason 的触顶与省略号、`<Esc>` 仍映射 `approval_decide("n")`、以及
  float 失败的 outcome/文案与 `/approvals` 的中性字形；另加一条**源码接线**断言，防止
  catch 里重新写回 `rejected`。

### 需要留意

- 正常审批路径**不变**：y = 允许一次、a = 自动允许后续、n / Esc = 拒绝，浮窗替换与队列
  推进与 v0.6.10 一致；本版只改 `说明` 的换行渲染与"浮窗打不开"这一失败分支的 outcome。
- `unavailable` 是"不可用/未决定"，不是拒绝：如果看到这条历史，说明当时浮窗没能打开
  （通常是 Lua 侧 RPC 失败），可以重试该操作让宿主重新发一次审批；它不会替你放行。
- 依赖未变：本版不动 `package.json` 的依赖锚点，lock 只随根 `version` 变化；依赖审计口径仍是
  runtime-only `npm audit --omit=dev`，本版未重新取数。
- `standards` 检查本版是**自然 0/0**（无新增/恶化违规），但扫描**达到 4000 文件上限**、结论
  是 WARN：覆盖面不完整，**不**代表全仓扫描完整。
- 本版**不声称** rc.2 真机运行：真机验证基线仍是 v0.6.8 的 rc.4 结构适配，本版的验证只到
  `npm run check` 与 `npm test`（build + smoke）。

---

## v0.6.9 → v0.6.10（feed 生命周期修复；宿主不变）

> **结论先行**：宿主不变（dsh `0.2.2-rc.4`；Node ≥24.9）。本版只修 feed 的 buffer 生命周期：
> `close_chat` / 子代理 view·chat 关闭之后，旧 `FeedRenderer` 已经排队的 40ms 节流 flush 与
> 500ms 活动 ticker 仍会向已删除的 buffer 写入，抛 `nvim_buf_set_lines: Invalid buffer id: N`
> 并刷 "render flush failed"。零破坏：不需要改配置、不需要重跑迁移，命令与键位不变。

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.6.10"
dsh --profile <name>
```

### 修了什么

- 新增 `src/feed/lifecycle.ts`：`disposeFeed` 在 buffer 被删**之前**停掉节流 timer / 活动
  ticker / whale ticker，并让 `schedule`/`flush`/`applyEvent` 变成 no-op。调用点是所有关闭
  路径：`disposeLiveSession`（`close_chat` wipe 前）、子代理 view/chat 关闭与 float 互换、
  `dsh-subagent-*-closed` 通知、`rollbackAttach`。
- Lua 侧 q/Esc 在 wipe buffer 前增加 `rpcrequest` **关闭握手**（`dsh-subagent-chat-close` /
  `dsh-subagent-view-close`；原有的 `*-closed` `rpcnotify` 保留，用于通知侧丢弃路由状态）：
  runner 先同步 dispose feed 再应答，Lua 收到应答后才 wipe buffer，40ms 窗口内不会再有 flush
  抢跑。
- 兜底（外部 `:bwipeout` 等不受控删除）：flush 失败时只有 `Invalid buffer id` 被当作生命周期
  事件——从构造时传入的 `idsProvider` 取**当前** buffer（`nvim_buf_is_valid` 校验）重绑定并
  全量重绘；没有可用 buffer 就静默停用。**其它 RPC 错误仍照常抛出**，不是把所有错误吞掉。

### 需要留意

- 如果你在插件之外 `:bwipeout` 了 chat / 子代理 buffer，但窗口仍由同一个 session/float 持有：
  以 `idsProvider` 返回的**当前** buffer 为准，旧 extmark 会重建，所以内容会整段重绘一遍
  （预期行为，不是重复输出）。
- 依赖未变：本版不动 `package.json` 的依赖锚点，lock 只随根 `version` 变化；依赖审计口径仍是
  runtime-only `npm audit --omit=dev`，本版未重新取数。
- `standards` 检查本版是**自然 0/0**（无新增/恶化违规），但扫描**达到 4000 文件上限**、结论
  是 WARN：覆盖面不完整，**不**代表全仓扫描完整。
- 本版**不声称** rc.2 真机运行：真机验证基线仍是 v0.6.8 的 rc.4 结构适配，本版的验证只到
  `npm run check` 与 `npm test`（build + smoke）。

---

## v0.6.8 → v0.6.9（pi-ai 嵌套 models 修复；宿主不变）

> **结论先行**：宿主不变（dsh `0.2.2-rc.4`；Node ≥24.9）。本版只修 llm-pi-ai 路由的
> 模型目录读取：配置段是 `providers.<route>.models` 的嵌套形状时，旧版把
> `providers.<route>.modelOverrides` 的键当成模型目录，导致 `/models` 只列出被覆盖的
> 子集、`/model <provider>/<model>` 拒绝其它已安装模型。零破坏，无需改配置，也不必
> 重跑任何迁移。

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.6.9"
dsh --profile <name>
```

### 修了什么

- `configuredModels` 支持 pi-ai 的嵌套形状 `providers.<route>.models`（条目可以是
  id 字符串或 `{ id }` 对象），route 键**严格匹配**：大小写敏感，兄弟 route 的模型
  不会混入；route 不在 `providers` 里时返回 `[]`。
- `modelOverrides` 不再被当成模型目录：只有 overrides、没有 `models` 的 route 返回
  `[]`（`/models` 退回信息行，`/model` 不再拒绝未被覆盖的已安装模型）。overrides 只是
  对内置目录已有条目的逐个覆盖，**不是**完整的模型目录发现。
- 既有形状（裸数组、顶层 `{ models: [...] }`，`llm-deepseek` 等）行为不变；空/畸形
  形状一律 `[]`，不抛错（目录读取保持 best-effort）。
- `scripts/smoke.ts` 覆盖单模型、多 provider 隔离、大小写严格匹配、overrides-only
  返回 `[]`、空与畸形形状，以及既有顶层形状。

### 需要留意

- 配置里没有显式 `models` 列表的 route 仍只显示信息行（提示
  `用 /model <provider>/<模型名> 切换`）：本版不猜测内置目录，也没有新增 provider
  catalog 发现。
- 依赖未变：本版不动 `package.json` 的依赖锚点，lock 只随根 `version` 变化；依赖审计
  口径仍是 runtime-only `npm audit --omit=dev`，本版未重新取数。
- rc.2 适配仍是结构适配，本版**不声称** rc.2 真机运行；真机验证基线仍是 v0.6.8 的
  rc.4 结构适配，本版没有新增真实模型对话验证。

---

## v0.6.7 → v0.6.8（dsh 0.2.2-rc.4 适配；宿主锚点前移）

> **结论先行**：本版 **v0.6.8** 只做宿主锚点前移（`0.2.2-rc.1` → **`0.2.2-rc.4`**；
> `peerDependencies` 与 `engines.dsh` 都是 `>=0.2.2-rc.4 <0.3.0`，Node 仍 ≥24.9）与
> 文档归档。**TUI 源码零改动**：rc.2 → rc.4 的 TUI 消费面只多了 `dsh-llm` 的一个错误码
> `CONTENT_REFUSED`。rc.4 宿主上已实测 headless 启动（exit 0），但**没有**做真实模型对话，
> 也**没有**在 rc.4 上逐项重跑能力 smoke——子代理 / AgentTeam / worktree / MCP / 工具错误码
> / batch append 的历史基线仍是 rc.1。逐项对比见 [docs/RC4-ADAPTATION.md](./docs/RC4-ADAPTATION.md)。

```bash
# 1) 升级宿主（显式带版本，别被 latest 装回旧版）
npm i -g @deepseek-ai/dsh@0.2.2-rc.4
dsh --version   # 期望 0.2.2-rc.4

# 2) 升级插件（git/tag 依赖只能用 add 带新 ref 重写）
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.6.8"
dsh --profile <name>
```

### 需要做什么

- **必须**：宿主 ≥ `0.2.2-rc.4`（低于它会因新 `engines.dsh` / peer 区间被判为不兼容）。
  从 `0.2.2-rc.1` 直接升到 `rc.4` 时，TUI 侧不需要额外步骤：会话格式包
  （`dsh-session-format*`）与 `dsh-session` 在 rc.2 与 rc.4 之间逐字节一致。
- **不需要**：改配置、改 profile 的 `cordis.patch.yml`、重跑任何数据迁移。0.2.2 系列的
  `session` / `subagent` / `agent-team` / `mcp` / `worktree` 类型面在
  rc.2 与 rc.4 之间逐字节一致；工具批量调度**没有独立包**（类型在 `dsh-tools` 的
  `lib/types/batch.d.ts` 与 `lib/types/executor.d.ts`，事件追加走 `dsh-session` 的
  `Session.append`），同样零差异。
- **拒答可见性**：模型被 DeepSeek 内容安全审核拒绝时，宿主报 `CONTENT_REFUSED`（此前是
  `MALFORMED_RESPONSE`）。TUI 不本地映射错误码，错误文本随会话事件原样显示；如果你有
  外部脚本按 `MALFORMED_RESPONSE` 分类拒答，需要改判 `CONTENT_REFUSED`。
  rc.4 的发布包里**没有** `safetyCheck` 配置键，不要按该开关写配置。

### 升级后怎么确认

- `dsh --version` → `0.2.2-rc.4`。
- 启动后 TUI 有 banner（`dsh-nvim-tui <版本> · channel 3`，本版为 `0.6.8`）、会话与
  statusline 正常；
  headless 场景下错误日志出现 `boot-complete`、`quit code=0`、`nvim-exit code=0`。
- 若用完整 profile（含其他插件）启动失败，先分清是**宿主**还是**混合 peer**问题：
  profile 树之外链接进来的插件会按 Node 原生规则解析裸导入，可能拿到 rc.2 拷贝。
  用只含 `@deepseek-ai/dsh-base` + `dsh-nvim-tui` 的最小 profile 复测，可把变量降到只剩 rc.4。

### 本版未支持 / 不声称

- rc3 的 DeepSeek 官网会话导入是**浏览器**功能（上传路由 + 浏览器 UI 槽位，owner-only），
  **没有** TUI 命令、**没有** CLI 子命令、**没有** TUI 可调用的导入 API → 不列为 TUI 支持。
- LiveShare 分享与 rc4 的桌面分享修复属 Web / Desktop；TUI 没有分享入口。
- rc.4 上只验证到「能启动并渲染」，不声称 rc.4 的能力级回归已全部通过。

---

## v0.6.6 → v0.6.7（/subagents 多行 label 不弹 picker 修复；宿主不变）

> **结论先行**：宿主不变（dsh 0.2.2-rc.1；Node ≥24.9）。本版只修 `/subagents` 在子代理
> `label` 为**多行**时不弹 picker 的问题——**v0.6.6 的 catalog 兜底解决的是「列表为空」，
> 不解决「label 含换行」**：列表只要有任意一条多行 label，v0.6.6 依旧不弹浮窗。零破坏，
> 无需改动配置，也不必重跑任何迁移。

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.6.7"
dsh --profile <name>
```

### 修了什么

- 根因：picker 的每一行都是 `nvim_buf_set_lines` 写入的**真实 buffer 行**，该接口拒绝
  含 CR/LF 的项（`'replacement string' item contains newlines`）。子代理 `label` 常是它
  整段多行任务 prompt，于是 `show_picker` 在浮窗打开**之前**抛错，`openPicker` 的 `.catch()`
  以 `settlePicker(null)` 静默 `resolve(null)` —— 表现就是 `/subagents` **什么都不弹**
  （而不是报错）。
- 现在两层都做单行化：`childRows` 侧新增 `singleLineLabel()`（把 `[\r\n\t]+` 折成一个
  空格，空 label 仍为空），让 picker 收到的行本身就是单行；Lua 侧 `show_picker` 与
  `update_picker` 再兜一层，任何调用方都不会把多行文本塞进 buffer。
- 原本单行的 label 渲染输出与 v0.6.6 一致，无行为变化。

### 需要留意

- 多行 label 在 picker 里折成一行（换行/制表符变空格），这是**渲染层**行为；子代理的
  实际任务文本不受影响。
- 依赖审计口径未变（runtime-only：`npm audit --omit=dev`）；devDependencies 不在门禁
  范围内，本版**不声称**已消除，也未重新取数（本次环境无 registry 访问）。
- rc.2 适配仍是结构适配，本版**不声称** rc.2 真机运行；真机验证仍只覆盖 rc.1。

---

## v0.6.5 → v0.6.6（/subagents 空 catalog 兜底；宿主不变）

> **结论先行**：宿主不变（dsh 0.2.2-rc.1；Node ≥24.9）。本版只修 `/subagents` 在宿主
> catalog 为空/失败时不弹 picker 的问题，**v0.6.5 不含该修复**（v0.6.5 标签创建于修复
> 提交之前）；从 v0.6.5 升级必须到 v0.6.6 才会带上。

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.6.6"
dsh --profile <name>
```

### 修了什么

- rc.1 的 `subagents.listChildren` 返回**空**（或抛错）、持久化 header 里也没有子会话时，
  `/subagents` 现在回退到**父会话自己的日志**：`subagent/catalog` 事件给出直系子会话的
  `id` / `label` / `mode` / `createdAt`，host catalog 非空时仍以它为准（日志只补不覆盖）。
- `/fork`、`/branch` 继承的父日志前缀（`inheritedEventCount` 之前的事件）不参与兜底，
  fork 的 `/subagents` 不会列出源会话的子代理，TTL 清理也只记 fork 自己的子会话。
- cleaned id 照旧隐藏（运行中的除外）；`subagent/catalog-diagnostic` 与只带 `reason`
  的载荷不算子代理。

### 需要留意

- 依赖审计口径未变（runtime-only：`npm audit --omit=dev`）；devDependencies 的 15 个
  high 不在门禁范围内，本版**不声称**已消除。
- rc.2 适配仍是结构适配，本版**不声称** rc.2 真机运行；真机验证仍只覆盖 rc.1。

## v0.6.4 → v0.6.5（工程标准化与 npm test/lint；宿主不变）

> **结论先行**：宿主不变（dsh 0.2.2-rc.1；Node ≥24.9）。本版只做工程标准化与
> 版本收敛，不改变 TUI 行为；升级步骤与 v0.6.4 相同。

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.6.5"
dsh --profile <name>
```

### 变化

- `npm test`（= `npm run smoke`）与 `npm run lint`（= `npm run check`）成为标准
  入口，CI/本地门禁统一用这两条命令；原有 `build` / `check` / `smoke` / `e2e`
  语义不变。
- 发布版本统一为 `0.6.5`（`package.json`、`package-lock.json`、`BUILD_VERSION`）。
- 门禁配置随上游 0.8.8 套件标准化：interaction-gate 与 quality-gate 已对齐
  （interaction 保持本地审批、不走 IM；quality 使用 `npm test` / `npm run lint` /
  standards）。supply-chain-gate 的依赖审计改为 **runtime-only**
  （`npm audit --omit=dev --json`，清单只读 `package.json` / `package-lock.json`），
  `dependency_audit` 为 PASS（0 block）。**devDependencies 不在门禁范围内**：全量
  `npm audit --json` 仍报 15 个 high（`@deepseek-ai/dsh-*` 开发依赖链与 `zod`），
  升级到本版不会改变这一结果，也不把其当作通过。
- 内置命令数保持 83 条，`docs/COMMANDS.md` 与 README 同步。

### 说明

- rc.2 适配仍为结构适配（宿主 npm registry 无 `0.2.2-rc.2`）；本版**不声称**
  rc.2 真机运行，真机验证仍只覆盖 rc.1。

## v0.6.3 → v0.6.4（`always` 改为自动允许；宿主不变）

> **结论先行**：宿主不变（dsh 0.2.2-rc.1；Node ≥24.9）。本版修正
> `always` 的语义：它不再把会话切成宿主 `never`（自动拒绝），而是在当前
> 会话开启 TUI 层自动允许。

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.6.4"
dsh --profile <name>
```

### 行为

- 审批浮窗按 `a`：当前请求 `allowed-once`，并开启会话级 auto-allow；
  后续 `approval/request` 不弹窗、直接 `allowed-once`。
- 宿主策略仍为 `ask`：每个请求仍写 `approval/asked` + `approval/decided`，
  审计链不丢。
- 状态栏显示 `⚡auto`；每次自动允许写 feed 通知和 `/approvals` 历史。
- `/yolo on|off` 控制同一开关；`off` 还会把旧版本遗留的 `never` 恢复为
  `ask`。
- auto-allow 是会话级内存态，重启/重开恢复逐项询问。

### 安全提醒

自动允许会让该会话后续所有需要审批的操作直接通过（包括沙箱升级、部署
审批等）。只在可信会话里开启；不再需要时立即 `/yolo off`。

## v0.6.2 → v0.6.3（审批浮窗替换修复；宿主不变）

> **结论先行**：宿主不变（dsh 0.2.2-rc.1；Node ≥24.9）。这是审批路径的
> bugfix，不新增接口。

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.6.3"
dsh --profile <name>
```

### 修了什么

- 旧审批浮窗存在时打开新审批，原先 `close_float(true)` 会发
  `dsh-approval-decided('n')`，把**新队列头**误结算成 `rejected`；现在静默
  关闭旧浮窗。
- `signal` abort / teardown 关闭审批浮窗时不再发送决定。
- 审批浮窗宽度按终端列数收敛；窄终端不再打不开。
- 审批浮窗和 `/approvals` 打开失败不再静默，给出可见错误提示。

### 需要留意

- 如果你在旧版本遇到过“审批通知出现、浮窗没出现、很快被拒绝”，升级后应
  消失；如果仍出现，请抓 `approval/asked` / `approval/decided` 与
  `nvim-tui-errors.log`，那说明还有另一条 answerer 在 TUI 之前接管。
- `/approvals` 仍然只显示**当前会话**的历史。

## v0.6.1 → v0.6.2（审批接缝 approval.pick；宿主不变）

> **结论先行**：宿主不变（dsh 0.2.2-rc.1；Node ≥24.9）。本版新增**公开扩展
> 接口** `TuiExtApi.approval.pick()`，`EXT_API_VERSION` 从 `0.1.0` 升到
> `0.2.0`；这是 additive change，已有插件不需要改。

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.6.2"
dsh --profile <name>
```

### 另一个插件怎么接管审批

```ts
ctx.on('approval/request', async (request, next) => {
  const tui = ctx.get('nvim-tui') as TuiExtApi | undefined
  if (!tui || tui.capabilities().headless === true) return next()

  const outcome = await tui.approval.pick(request)
  return outcome === 'unavailable' ? next() : outcome
}, { prepend: true })
```

- **必须 `prepend`**：TUI 内置审批浮窗已经占着链，后注册的 answerer 不会执行。
- `headless` 时 `pick()` 返回 `'unavailable'` 且不弹窗，才允许 `next()`；一旦
  显示过窗口，就不能再转给下一条链。
- TUI 的 `approval/request` 内置浮窗保持不变；外部不接管时仍由它兜底。

### 行为变化：picker 队列

`ui.picker` 从「新 picker 顶掉旧 picker」改为**串行队列**（与 approval picker
共享）。这修复了并发审批互相取消的问题；依赖“后开即取消前一个”的扩展需要
改为等待/关闭自己的 picker。`signal` abort 会静默关闭 picker 并返回
`'cancelled'`，不会用迟到的 `dsh-picker-cancelled` 取消下一个 picker。

### 验证

- `npm run build` / `check` / `smoke` 全绿；smoke 覆盖 headless 不弹窗、
  已 abort 不弹窗、四词返回值、未知值 fail-closed。
- dsh 0.2.2-rc.1 隔离 profile 启动正常。

## v0.6.0 → v0.6.1（TUI 新功能；宿主不变）

> **结论先行**：宿主不变（仍为 0.2.2-rc.1；Node ≥24.9）。本版把 0.2.2 中
> TUI 能承载的新功能做成原生命令，不引入新的宿主依赖。

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.6.1"
dsh --profile <name>
```

### 新增命令（77 → 81）

- `/quote`：聊天区当前行/可视选择 → `> ` 引用块插入输入框；长引用折叠预览。
- `/copy [history|last|raw]`：完整历史 Markdown（含原日志路径）/ 最后回答 /
  原始 JSONL 复制到系统剪贴板。
- `/steps [all|final]`：隐藏工具/子代理/工作流卡，只保留正文与通知；偏好持久化。
- `/stats [回合号]`：每轮步骤、工具、token/缓存与耗时。
- `/export md` 的头部现在含会话 id、标题、原始日志路径。

### 范围说明

Web 专属的 0.2.2 功能（统一右键菜单、文件预览侧栏树、插件管理富文本页、
开发者统计 Web 面板、Git worktree UI、个性化推荐、6 种新 UI 语言）不适用于
TUI；本版不声称支持它们，TUI 提供的是上面对应能力的原生等价物。

### 验证

- `npm run build` / `check` / `smoke` 全绿；命令表 81 条。
- rc1 隔离 profile 启动正常；0.6.1 构建可渲染。
- 系统剪贴板在真实终端由 `pbcopy`/`wl-copy`/`xclip`/`xsel`/`clip` 提供；
  CI 不直接改写用户剪贴板。

## v0.5.2 → v0.6.0（宿主 0.2.1-rc.4 → 0.2.2-rc.1；Agent.model/投影/工具适配）

> **结论先行**：宿主必须升到 **0.2.2-rc.1**，Node 必须 **>=24.9**。本版不兼容
> 0.2.1 宿主：0.2.2 改了 Agent 模型选择、Session Projection 异步注册和 tools
> 执行器，插件不能同时正确跑在两边。`engines.dsh` 声明整个 v0.2.2 系列：
> `>=0.2.2-rc.1 <0.3.0`。

```bash
npm i -g @deepseek-ai/dsh@0.2.2-rc.1
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.6.0"
dsh --profile <name>
```

### 这次改了什么

- **Agent.model**：`installModelSelection(agentCtx)` 不再接收 ModelRef。TUI 的
  `/model`、难度路由、识图临时切模与回合结束恢复改为调用
  `agent.model.select()`，读取 `agent.model.current()`；选择会写入
  `model/selection` 事件，resume 后仍保留。
- **Session Projection**：注册改为异步；`cachedSnapshot(meta, keys)` 移除了旧的
  `inheritedEventCount` 参数。TUI 读取优先用 `snapshot(session,[key])`，host-only
  单元回退到 `stateOf`。
- **tools 执行器**：native/PTC 拆成按 Agent 作用域选择的插件；`tui_command`
  注册和 `/mcp` 工具清单继续工作，native executor 由 `dsh-base` 提供。
- Cordis 升到 4.1；Node engine 升到 24.9。
- 保留 `/schedule` 的 TUI `sessionController` 适配器。

### 升级注意

- 旧 profile 里的第三方插件若仍锚在 0.2.1，会被宿主按兼容性跳过；这是上游
  版本约束，不是本插件的问题。
- `/preset ptc` 是否可用取决于 v0.2.2 的 PTC overlay/preset；默认 native
  executor 可用。
- 可选宿主行（`/deps install`）不变：schedule/terminal/workspace-changes 等。

### 验证与限制

- `npm run build` / `check` / `smoke` 全绿。
- 隔离 DSH_HOME + 本地 dsh 0.2.2-rc.1 启动：插件激活；运行时探针确认
  `Agent.model`、26 个工具（含 `tui_command`）、`schedule`、投影读取均可用。
- rc1 `evaluatePluginCompatibility`：0.2.2-rc.1 / 0.2.2 / 0.2.3 通过，0.3.0 拒绝。
- 真机模型回合受上游 `No available channel for model deepseek-flash` 影响，
  未作为模型成功证据；0.2.2 后续补丁版未逐一真机验证。

## v0.5.1 → v0.5.2（schedule 修复；宿主不变）

> **结论先行**：宿主不变（仍为 0.2.1-rc.4），只修 TUI 组合里
> `dsh-schedule` 永久 pending 的问题。已装过 `/deps install` 的 profile
> 不需要重装 schedule 行。

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.5.2"
dsh --profile <name>
```

### 根因

`dsh-schedule` 的 `static inject` 包含 `sessionController`，投递时调用
`resolveAgent(sessionId)`。这个服务由 Web/API 组合提供
（`dsh-api-session-controller` + API gateway + client connection +
file-upload），TUI profile 没有它，所以 loader 一直显示：

```
schedule (@deepseek-ai/dsh-schedule): pending (waiting for service: sessionController)
```

### 修复

TUI 启动时提供一个窄适配器，只实现 `resolveAgent`：

- live 会话 → 直接返回 Agent；
- 非 live 会话 → 走 `ensureLiveSession()` 后台恢复（不切换当前聊天）；
- 恢复失败 → 返回 `{ error }` 让 schedule 重试。

不挂 `dsh-api-session-controller`，避免把整套 Web 栈装进 TUI。

### 验证

隔离 profile（rc4 + schedule 行）启动后，探针确认 `app.svc('schedule')` 已
激活；`npm run smoke` 覆盖 live session 解析。schedule 的**真实投递**仍建议
在带凭据的真实终端创建一条 1 分钟后的提醒验证一次。

## v0.5.0 → v0.5.1（宿主前移 0.2.1-rc.2 → 0.2.1-rc.4；零代码改动）

> **结论先行**：本版只把依赖/类型锚点前移到 **dsh 0.2.1-rc.4**，TUI 运行时代码
> 没有改动。`engines.dsh` 仍是 `>=0.2.0-rc.2 <0.2.2`，因此 rc.2 / rc.3 / rc.4
> 都仍在兼容范围内（rc4 的 `evaluatePluginCompatibility()` 实测三者均通过）。

```bash
npm i -g @deepseek-ai/dsh@0.2.1-rc.4
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.5.1"
dsh --profile <name>
```

### 这次改了什么

- 15 个 `@deepseek-ai/dsh-*` peer/dev 依赖：`0.2.1-rc.2` → `0.2.1-rc.4`。
- `@deepseek-ai/cordis`：`~4.0.4` → `~4.0.5`（rc4 的 peer 要求）。
- 移除 `@deepseek-ai/dsh-invariants`：rc.4 未发布该包，rc4 的 `dsh-agent` /
  `dsh-tools` 也不再把它列为 peer；它只是 rc.2 时代遗留的 devDependency。
- 重新生成 lock，无 rc.2 残留；README 兼容矩阵补充 rc.3 / rc.4。
- **没有命令、UI、事件或配置行为变化**；v0.5.0 的功能/限制说明继续适用。

### 为什么是零破坏

rc.3 的官方变更是 Web 侧栏“更多”菜单与未发送草稿修复；rc.4 只修复 ACP 模式
诊断输出混入 stdout。二者都不在 TUI 的调用路径上。实际 diff 验证：本插件消费的
8 个核心包 + 11 个可选 host 包的 `lib/`（含 `.d.ts`）在 rc.2 与 rc.4 之间**没有
差异**，只有 `package.json` 版本号变化；`tsc` 对着 rc.4 真实类型通过。

### 可选宿主行

与 v0.5.0 相同：`/schedule`、`/terminal`、`/changes` 宿主快照等仍需
`/deps install`；rc.4 的 `dsh-schedule` / `dsh-terminal` / `dsh-terminal-bash`
等包仍存在。

### 验证与限制

- `npm run build` / `check` / `smoke` 在 rc.4 类型面上全绿。
- 用隔离 DSH_HOME + 本地 dsh 0.2.1-rc.4 实际启动：插件行激活，TUI 渲染 prompt
  并创建 session。
- **完整真机 e2e 未完成**：隔离 home 没有 API key，host 报
  `MISSING_CREDENTIAL`；这不是插件兼容失败。真实终端带凭据可复跑
  `npm run e2e`。
- 0.2.2 / 0.3.0 仍未验证，故 `engines.dsh` 上界保持 `<0.2.2`。

## v0.4.14 → v0.5.0（功能批次，宿主不变；零破坏）

> **结论先行**：宿主**不变**（仍为 0.2.1-rc.2；`engines.dsh` 仍为
> `>=0.2.0-rc.2 <0.2.2`），无需升级 dsh。本版是 7 个能力面的功能批次，
> 无破坏性 API 变更；有几处**行为变化**需要知道，见下。

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.5.0"
dsh --profile <name>
```

### 新增能力（命令数 68 → 77）

- **审批/提问**：审批浮窗显示 `callId` 对应的工具参数与本地化 `displayReason`；
  提问支持 `<C-e>` 自定义文本（plan review 的反馈可用）。
- **交付物/改动**：消费 `deliverables/presented`；`/changes` 优先用宿主
  `workspace/changes` 快照并支持 hunk 对比（`/deps` 新增 `workspace-changes` 行）。
- **导出/反馈**：`/export log` 导出 canonical JSONL；`/feedback` 会话级分类反馈。
- **设置/账号**：`/settings form` 表单化写入、`/settings key` 打开凭证文件、
  `/account` 状态/余额/浏览器登录（服务名修正为 `deepseekAccount`）。
- **定时提醒/终端**：`/schedule` 与 `/terminal`（nvim PTY 控制台 +
  `/terminal shell` 原生 `:terminal`）。
- **PTC/CLI**：PTC 子调用嵌套渲染、image offload 提示、`--resume/--continue/
  --model/--permission/--help/--version`。
- **文件/大纲/检查**：`/files`（netrw）、`/preview`、`/upload`、`/outline`、
  `/cordis`、`/mcp tools|config|resources`。

### 行为变化（非破坏）

- `/export` 无路径时默认写到**会话 cwd**（此前是进程 cwd）；显式路径不变。
- `/feedback` 现在是 TUI 原生命令（覆盖同名官方命令）：支持分类/文本；直接
  `/feedback <文本>` 仍等价于记录一条无分类反馈。
- `activeSessionCwd` 优先读 `workingDirectory` 服务：`/cwd` 后 `/files`、
  `/preview`、`/upload`、`/deliverables` 的相对路径会跟随新目录（这是修复，
  但会让此前依赖旧 header 的脚本看到不同结果）。
- `/settings` 新增 `form` / `key` 子命令；原 `edit` / `set` 保持。
- CLI 现在会解析 app 参数；dsh launcher 的 `--patch` 等 flag 会先被剥离。

### 可选宿主行（首次使用前）

`/schedule`、`/terminal`、`/changes` 宿主快照等依赖可选行，先执行：

```bash
/deps install
```

- `/schedule`：`dsh-schedule`
- `/terminal`：`dsh-terminal` + `dsh-terminal-bash`
- `/changes` 宿主快照：`dsh-workspace-changes`
- `/files` 使用 nvim 自带 netrw（用户配置禁用时提示改用 `/dir`）

### 验证与限制

- `npm run build` / `check` / `smoke` 全绿；77 个命令与 `docs/COMMANDS.md` 一致。
- 真机 e2e **未完成**：当前沙箱禁止写 `~/.dsh/profiles/<profile>/cordis.yml`
  （EPERM），属 workspace-write 限制；真实终端可跑 `npm run e2e`。
- `/schedule`、`/terminal` 的真实宿主服务需先 `/deps install` 并重启/HMR；
  `/account login` 浏览器 OAuth 未真机验证；`/preview` 图片/PDF 走系统打开；
  `/cordis`、`/mcp config` 为只读检查；新增文案的 en 字典尚未逐条补齐。

## v0.4.12 → v0.4.14（宿主 0.2.0-rc.2 → 0.2.1-rc.2；新增 /cwd；兼容判定改 engines.dsh）

> **结论先行**：宿主需升到 **0.2.1-rc.2**。本版把兼容判定从精确 peer 换成范围，
> **一个插件版本可跨多个宿主**（v0.4.13 未单独发布，内容并入本版）。

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.4.14"
```

### 新增 `/cwd`

`/cwd` 显示会话工作目录，`/cwd <路径>` 切换（相对路径按 `cd` 语义解析）。
走 dsh 0.2.1 的 `workingDirectory` 服务，**只改本会话目录，不动已有进程与权限**。
宿主没有该服务时会明确提示"不支持"，而不是报失败。

### 兼容判定改用 `engines.dsh`

0.2.1 起宿主**优先看 `engines.dsh`**，声明后 `peerDependencies` 被忽略。
故声明 `>=0.2.0-rc.2 <0.2.2`：用宿主自己的 `evaluatePluginCompatibility()` 实测，
0.2.0-rc.2 / 0.2.1-rc.1 / 0.2.1-rc.2 **全部兼容**，0.2.2 及 0.3.0 **故意不收**
（未验证过的版本不声明兼容）。

### 未接入

`DeepSeek Search & Fetch`（宿主/适配器层，插件类型面无导出）、`/compact`（本插件早有）、
`PluginRecord` / `LlmCallControls`（可选能力，不接入不影响正确性）。

### 升级步骤

```bash
npm i -g @deepseek-ai/dsh@0.2.1-rc.2
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.4.14"
dsh --profile <name>
```

（0.2.1-rc.2 在 `next` 上，`latest` 仍是 0.2.0-rc.2。）

### 为什么是零破坏

官方 notes 只有两条（V4.1-Flash-1017、Search/Fetch），但类型面有 38 个文件变化，故以代码 diff
为准：`dsh-llm` peer **无变化**；`dsh-agent` 去掉 `invariants`；`dsh-tools` 新增
`dsh-working-directory`（随宿主安装）。**`content.d.ts`（`MessageSourceMap`）哈希完全相同**，
`/todo` 守卫的 `source.kind` 不受影响；我们导入的全部符号均仍在；`tsc` 对着 0.2.1-rc.2 的
真实 `.d.ts` **通过**。

### 未接入的新功能

`DeepSeek Search & Fetch` 在插件可达的类型面里**没有对应导出**（宿主/适配器层能力）；
`V4.1-Flash-1017` 是模型 id，价格表有 `/flash/i` 兜底匹配。**TUI 侧没有可接的钩子。**

### ⚠️ 升级后会连带跳过锚在旧版的插件

本机实测 **9 个插件被跳过**（`dsh-memory` / `dsh-knowledge-base` / `dsh-audit-trail` /
`dsh-evidence-gate` / `dsh-orchestrator` / `dsh-quality-gate` / `dsh-role-guard` /
`dsh-spec-gate` / `dsh-test-design-gate`）。两处易误判：

1. 报错字段是 **`requirements`**（不再是 `peerDependencies`）—— 用旧字样 grep 会漏；
2. 即使写范围（`>=0.2.0-rc…`）**也仍被跳过** —— prerelease 的范围**不跨 rc**。

## v0.4.11 → v0.4.12（功能与修复，宿主不变；零破坏）

> **结论先行**：宿主锚点**不变**（仍是 0.2.0-rc.2），无需升级宿主。

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.4.12"
dsh --profile <name>
```

### 新增：`/models` 显示图像能力标记

`🖼` = 宿主报告支持图像 / `?` = 宿主没有该模型的模态信息 / 无标记 = 仅文本。
三态而非布尔：`?`（没查到）与"仅文本"（查到了但不支持）是**两种不同的失败**，排查方向完全不同。

### 修复：`/diff` 的四个独立问题

对照此前开在**标签页**里，而插件强制 `showtabline=0` —— 打开了却没有任何视觉提示。
现改为**两个并排的独立浮窗**（浮窗不能被 `vsplit`，实测会得到一条 136×2 的细缝），
并补上两栏**只读**（复用 `lock_popup_buffer`）与**打开即普通模式**（交出焦点后按真实
`<Esc>`；`:stopinsert` 在焦点切换后会静默失效，本仓已有文档）。

### 已知限制

两个独立浮窗**无法用 `scrollbind` 联动**（浮窗不在标签页布局内），`]c`/`[c` 跳改动时同步，
**自由滚动长文件时可能错位**。

## v0.4.10 → v0.4.11（功能新增，宿主不变；零破坏）

> **结论先行**：宿主锚点**不变**（仍是 0.2.0-rc.2），无需升级宿主。本版只是功能与修复。

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.4.11"
dsh --profile <name>
```

### 新增：官方命令注册表接入

任何插件通过 `ctx.commands`（`@deepseek-ai/dsh-commands`，由 `dsh-base` 装配）注册的命令，
现在**在 TUI 里能补全、能执行**：输入 `/` 即出现在补全框，提交时会先问这张表。
`/commands` 可列出注册表。

**参数补全的边界**：官方描述符只提供自由文本 `input.hint`（无结构化文法），所以
**显示"该填什么"，但不弹参数选择框** —— 要做只能由官方侧声明枚举，或在 TUI 里硬编码
某个插件的子命令（那会把插件知识塞进 TUI，不建议）。

### 修复

- 官方合并**不再被永久跳过**：启动时无活跃会话会把这次合并记为"欠着"，在会话就绪后偿还。
- `/changes` 选中按 Enter 不再无反应（跨命令派发少了前导斜杠）。

## v0.4.9 → v0.4.10（宿主 0.2.0-rc.1 → 0.2.0-rc.2）

> **结论先行**：**代码零改动**，只是锚点前移。rc.2 现为 `latest`。

```bash
npm i -g @deepseek-ai/dsh@0.2.0-rc.2
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.4.10"
dsh --profile <name>
```

### 为什么是零破坏

双版本 tarball diff：`dsh-agent` / `dsh-llm` / `dsh-tools` / `dsh-session` 的
**peer 键集合差异 0 行**、`lib/types` **逐文件 0 个不同**。rc.2 的改动全在宿主与
Web/桌面侧。

### 两条官方变更与本项目的关系

- **模型目录更新到 pi-ai 0.87.1，部分旧模型 ID 被移除**：实测本机未触发任何
  `unknown/invalid model` 错误；若你保存过已移除的模型 ID，用 `/model` 重选即可。
- **实验性异步问答模式**：仅 Web/桌面侧，未出现在插件可达的服务面，TUI 无需接入。

### ⚠️ 另有两个插件需前移锚点

`dsh-memory@0.2.2`（精确锚 `0.2.0-rc.1`）与 `dsh-chat-interaction@0.2.0`
（`^0.2.0-rc.1` —— **prerelease 的 caret 不跨 rc**，故 rc.2 也不匹配）。

## v0.4.8 → v0.4.9（宿主 0.1.7-rc.2 → 0.2.0-rc.1）

> **结论先行**：**代码零改动**只是锚点前移（外加一项结果未知的呈现改进）。
> 0.2.0-rc.1 在 `next` dist-tag 上，`latest` 仍是 0.1.7-rc.2。

### 升级步骤

```bash
npm i -g @deepseek-ai/dsh@0.2.0-rc.1
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.4.9"
dsh --profile <name>
```

### 为什么这次是零破坏

双版本 tarball diff：`dsh-agent` / `dsh-llm` / `dsh-tools` 的类型面**各 0 文件不同**，
peer **键集合完全相同**；`dsh-session` 仅**新增**一个类型导出 `ToolCallRecovery`。

### 本版同时改进：工具结果未知的呈现

0.2.0 修复了"工具调度异常后对话无法继续"，并明确**结果未知的操作要先核实副作用、
不盲目重试**。本版据此把 `TOOL_OUTCOME_UNKNOWN` 从普通失败里区分出来（`⚠` + 先核实提示），
因为它可能**已经生效** —— 标成 `✗` 会诱导重跑一件已经发生过的事。

### ⚠️ 另外两个插件也需要前移

实测 `dsh-memory@0.2.1`（精确锚 `0.1.7-rc.2`）与 `dsh-chat-interaction@0.1.8`
（范围未含 0.2.0）会被 0.2.0-rc.1 跳过，两者都要各自发布新锚点。

## v0.4.7 → v0.4.8（宿主 0.1.7-rc.1 → 0.1.7-rc.2）

> **结论先行**：**代码零改动**，只是 peer 锚点前移。rc.2 已成为 `latest`。
> 但 peer 是**精确版本**，所以 v0.4.8 与 rc.1 宿主**不匹配** —— 请宿主与本插件一起升。

### 升级步骤

```bash
# 1) 先升宿主（rc.2 现在是 latest）
npm i -g @deepseek-ai/dsh@latest

# 2) 再升插件
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.4.8"

# 3) 重启
dsh --profile <name>
```

### 为什么这次是零破坏

双版本 tarball diff 逐包比对 `lib/types` 与 `peerDependencies`：

- `dsh-agent`：类型面**完全一致**
- `dsh-llm`：**纯新增**（`ACCOUNT_QUOTA_EXCEEDED_CODE` / `projectToolUpdates` /
  `ToolUpdate` / `ToolHistory` / `ProjectedToolUpdates`，以及可选字段 `toolUpdate`）
- `dsh-tools`：**纯新增**（审批决策的可选 `displayReason`)

无移除、无签名变更。peers 本身逐字节相同，所以只有锚点字符串变了。

### ⚠️ rc.2 会跳过锚在 rc.1 的插件

升级宿主后，profile 里**每个锚定 `0.1.7-rc.1` 的插件都会被整个跳过**：

```
dsh: skipping profile bundle "dsh-memory": Error: Plugin dsh-memory@0.2.0 is
    incompatible with dsh 0.1.7-rc.2: peerDependencies {…}
```

**这不是本插件的问题** —— 是 peer 精确锚点与 rc.2 兼容性检查共同作用的结果。
排查方法：把启动 stderr 抓下来看 `skipping profile bundle` 那几行，逐个项目前移锚点。

若你暂时不想动这些插件，可以**留在 v0.4.7 + rc.1**（那一组是自洽的）。

## v0.4.6 → v0.4.7（宿主 0.1.5-rc.2 → 0.1.7-rc.1）

> **结论先行**：这是**跨宿主版本**的升级，**不是**零破坏。插件与宿主必须一起动，
> 且升级后**必须重启**。若你暂时不想动宿主，**请留在 v0.4.6**（它锚定 0.1.5-rc.2）。

### 升级步骤

```bash
# 1) 先升宿主（0.1.7-rc.1 在 next dist-tag 上）
npm i -g @deepseek-ai/dsh@0.1.7-rc.1

# 2) 再升插件（git 依赖用 add 带新 tag，update/--latest 推不动 git ref）
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.4.7"

# 3) 重启
dsh --profile <name>
```

### 为什么是破坏性的：锚点语义变了

0.1.5 时期 peer 是**区间**（`^0.1.5-rc.2`），于是 rc.1 与 rc.2 可互换。
0.1.7 的 peer 改成**精确版本**：

```
"@deepseek-ai/dsh-agent": "0.1.7-rc.1"    ← 无 ^
```

本插件随之精确锚定，**不能再跨 rc 混用**。若插件声明 0.1.7-rc.1 而宿主仍是
0.1.5-rc.2，peer 不匹配，且类型面已按 0.1.7 校验，运行可能报错。

### 本次适配的三处改动

1. **`source.kind` 的 `'plugin'` 被官方移除**（真破坏性变更）。
   `MessageSourceMap` 改为「每个生产者在自己的模块里声明自己的 kind」，
   官方注释明确 *there is no shared catch-all `plugin` kind*。
   本插件按官方范例（`dsh-tools` 的 `tool-registry`）用 module augmentation
   自建 `'nvim-tui-todo-guard'`，并交叉 `ContextFormed` 以保留
   `form: 'notice'` + `summary`（渲染层靠这对字段把注入内容折叠成一行 dim notice，
   而不是伪装成用户输入）。
2. **PTC 服务改名**：`dsh-code-runtime*` 止于 0.1.5-rc.3，0.1.7 换成
   `dsh-ptc-runtime`（服务名 `ctx.codeRuntime` → `ctx.ptcRuntime`）。
   服务清单**双列两代**，因此 0.1.5 与 0.1.7 宿主都能正确报告 `/deps` 状态。
3. **peer 锚点精确化** + devDependencies 补齐 0.1.7 新增的 peer 集
   （`dsh-workspace` / `dsh-sandbox(-policy)` / `dsh-ptc-runtime` /
   `dsh-scope` / `dsh-session(-projection)` / `dsh-system-prompt` /
   `dsh-typert-protocol` / `dsh-invariants` / `dsh-util-values` /
   `dsh-user-approval` / `cordis ~4.0.4`）。本地装需 `--legacy-peer-deps`
   （这些包互相 peer 依赖同一精确版本，npm 严格解析无解；运行时由宿主提供）。

### 本版修复：startup 警告不再画到输入框

升到 0.1.7 后，`dsh: warning: 1 entry did not activate` 会出现在**输入框那一行**并把
光标顶到状态栏上。根因：`dsh` 进程自己持有终端（`fd0/1/2 → /dev/ttysNNN`），
而插件跑在它 spawn 的 `nvim --embed` 里（fd 全是 unix socket）；宿主用
`process.stderr.write` 写激活诊断，裸字节直接落到我们正在画的终端上（这些字节
**不在任何 buffer 里**，只在终端字节层）。

本版在**模块顶层**接管 `process.stderr.write`（警告来自 dsh 重写 `cordis.yml`
触发的 reload，发生在插件求值之后，故顶层足够早），缓冲后**回放进聊天区**。
**诊断不丢**；`DSH_NVIM_TUI_HOST_STDERR=raw` 可关闭接管。

> 你仍会看到那行警告 —— 但它现在**在聊天区**（带 `· `前缀），而不是画在输入框上。

### 本版未做的适配（有意）

0.1.7 的新功能 —— MCP 资源发现与 URI 模板、headless `--json`、插件管理页、
侧边栏预览等 —— **绝大多数是宿主/Web 侧实现**。TUI 通过既有服务面
（如 `tools.schemas()`，签名未变）自然获得，**不需要 TUI 侧改动**。
Agent Team 面板、Word/Excel 预览、语音转写等为 Web 专有，TUI 不涉及。

### 验证

- 类型面：`check`（含 arch-check / app-ops-check）/ `smoke` / `i18n`
  对着 0.1.7-rc.1 的真实类型面全绿（`tsc --noEmit` 0 错）。
- **真机 e2e**：隔离 `DSH_HOME` 内装 0.1.7-rc.1 宿主 + link 本插件，headless 跑通
  （`EXIT=0`、dump 正常、版本横幅 / history replay / turn 开合 / 状态栏渲染均正确）。

## v0.4.5 → v0.4.6（发布物修正 + 门禁加固，零破坏）

> **结论先行**：只升插件即可，不需要动宿主、不需要改 `cordis.patch.yml`。
> peer 锚点仍为 `^0.1.5-rc.2`。**若你已装 v0.4.5 可不必升级**（残留文件无人引用，
> 不影响运行）；**新装请用本版**。

### 升级步骤

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.4.6"
dsh --profile <name>     # 重启生效
```

### 本版修正

- v0.4.5 的包里残留了两个已删除功能的编译产物
  （`lib/commands/commands/bell.{js,d.ts}`）—— 因为 `lib/` 既提交进 git
  也随包发布，而 **tsc 不会清理已删源文件的产物**。本版已清除。
- 为此在 `check-arch` 增加第 9 条规则：`lib/` 下每个产物都必须有对应源文件，
  否则门禁失败。以后这类残留不会再流到发布物。

## v0.4.4 → v0.4.5（移除 /bell 与终端通知，零破坏）

> **结论先行**：只升插件即可，**不需要动宿主、不需要改 `cordis.patch.yml`**。
> peer 锚点仍为 `^0.1.5-rc.2`（本版未改）。

### 升级步骤

```bash
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.4.5"
#   TUI 内等价命令：/plugin update kovey/dsh-nvim-tui#v0.4.5

dsh --profile <name>     # 重启生效
```

### 本版变更

- **`/bell` 命令已删除**，响铃与终端通知（OSC 9 / 777）功能一并移除。
  原因：插件所在的 nvim 以 `--embed` 启动，其 `fd 0/1/2` 是 nvim↔宿主的 unix
  socket（`vim.uv.guess_handle(1)` 报 `"pipe"`），**从 Lua 侧没有任何通道能到达
  终端** —— 写转义不但无效，还会摧毁终端显示（v0.4.2 的真实事故：表现为「TUI
  窗口消失」但进程没死）。若你之前配置过 `/bell`，该设置不再有任何作用。
- 命令总数 47 → 46。`/help` 与补全里不再出现 `/bell`。
- **`check-arch` 规则 3c 修复两处盲区**（只遍历已登记文件、正则漏 `W()` 写法）。
  修好后暴露出 7 处此前静默的跨域写，已按既有模式显式登记归属。这对使用者无行为
  影响，但意味着以后命令层的架构违规不会再被门禁放过。

### 若你在 v0.4.2 / v0.4.3 上遇到过显示异常

那些版本的终端通知会向 RPC 通道写转义序列并透传到终端，导致显示被摧毁、乱码
（`64;1;2;4;6;17;18;21;22c` 这类设备属性应答滞留回显）。升级到本版即可根治
（功能已不存在）。

## v0.4.3 → v0.4.4（崩溃修复，零破坏）

> **结论先行**：只升插件即可，**不需要动宿主、不需要改 `cordis.patch.yml`**。
> peer 锚点仍为 `^0.1.5-rc.2`（本版未改）。**这是崩溃修复，建议尽快升级。**

### 升级步骤

```bash
# git 依赖：用 add 带新 tag 重写 ref（update/--latest 推不动 git ref）
dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.4.4"
#   TUI 内等价命令：/plugin update kovey/dsh-nvim-tui#v0.4.4

dsh --profile <name>     # 重启生效
```

### 本版修复

- **非 TTY 不再发射转义序列**（v0.4.2 引入的回归）。原 `raw()` 无条件往 `io.stdout`
  写 OSC/BEL，未检查 stdout 是否为终端；在管道 / headless / 重定向场景泄漏出去的
  序列会让终端产生**无人读取的设备属性应答**，滞留字节污染 nvim RPC 流，导致会话
  异常退出。现加 `stdout_is_tty()` 守卫，两侧保守（探测失败即拒绝发射）。
- 若你曾在终端见到类似 `64;1;2;4;6;17;18;21;22c` 的乱码，那正是该应答 —— 升级后
  不再出现。

### 排查提示

该崩溃**不会留下有用的错误日志**（字节层即被打断，`uncaughtException` 上下文不足）。
若以后再遇到「会话莫名退出」，优先看**终端里的乱码**而不是日志。

## v0.4.2 → v0.4.3（插件升级，零破坏）

> **结论先行**：只升插件即可，**不需要动宿主、不需要改 `cordis.patch.yml`**。
> peer 锚点仍是 `^0.1.5-rc.2`（本版未改）。

### 升级步骤

```bash
# git 依赖：必须用 add 带新 tag 重写 ref（见文首说明；update/--latest 都推不动）
dsh plugin --profile nvim-tui add "kovey/dsh-nvim-tui#v0.4.3"
#   TUI 内等价命令：/plugin update kovey/dsh-nvim-tui#v0.4.3

dsh --profile nvim-tui     # 重启生效
```

### 本版新增

- **`/plugin update`**：补齐安装的对称操作。此前 `/plugin` 只有 install/remove，
  目录外插件在 TUI 里没有更新入口。npm 依赖用 `update [--latest]`；
  **git/tag 依赖用 `update <owner/repo#新ref>`**（内部路由到 `add`）。
- `/market update-all` 现在会**点名哪些 git/tag 依赖未被推进** —— 它跑的
  `pnpm update` 不带 `--latest`，对 git 依赖无效，此前会让人误以为「全部已更新」。

### 本版修复

- **更正了本文档此前 9 处关于 git 依赖升级的错误说法**（原写「必须带 `--latest`」）。
  实测：`update --latest` 对 `github:…#tag` **无效**（只重写 npm semver 范围），
  且它会**成功退出却什么都不改**。唯一有效的是 `add` 带新 ref。

## v0.4.1 → v0.4.2（插件升级，零破坏）

> **结论先行**：只升插件即可，**不需要动宿主、不需要改 `cordis.patch.yml`**。
> peer 锚点仍是 `^0.1.5-rc.2`（本版未改），宿主 0.1.5-rc.2 无需变动。

### 升级步骤

```bash
# git 依赖：必须用 add 带新 tag 重写 ref（update/--latest 都推不动 git ref —— 已实测）
dsh plugin --profile nvim-tui add "kovey/dsh-nvim-tui#v0.4.2"
#   TUI 内等价命令：/plugin update kovey/dsh-nvim-tui#v0.4.2

dsh --profile nvim-tui     # 重启生效
```

> 本版改动了 Lua 侧模块（含 `rpc.lua`、新增 `goto_file.lua`）与 nvim 启动期
> 预加载列表，**必须重启**才能生效 —— 运行中的实例不会热加载。

### 本版新增

- **鲸鱼重做**：从**官方 logo 矢量路径**离线光栅化（不再是手绘网格），按窗口宽度
  分 24/32/48 列三档，含呼吸浮动 + 喷气动效。
- **待办清单闭环**：新增回合收尾闸，未完成项会真正走完「实时更新 → 落盘 → 清槽」；
  并修掉状态栏徽标在清单结束后不清的缺陷。
- **审批历史** `/approvals`：本会话的批准/拒绝记录，**按会话落盘、重启后仍在**。
- **会话日志健康检查**：`/doctor` 现在会点名曾有日志故障的会话（依据 host 留下的
  `.corrupt-backup`），并给出可执行的出路（`/fork` / `/export`）。
- **从转录行跳到文件**：`<C-w>f` / `gF` 打开光标所在行引用的文件（支持 `:LINE`）。

### 本版修复

- **响铃无声**：`R.bell()` 原先用 `vim.api.nvim_out_write`，该 API 把文本当 **UI
  消息**派发、不写 fd，因此响铃自写下起就是无声的。（**后续处置**：该功能连同其
  OSC 通知已在 v0.4.5 整体移除 —— 插件所在的 nvim 以 `--embed` 运行，stdout 是
  RPC socket 而非终端，任何原始转义都到不了 tty，反而破坏显示。）
- **审批点缺提醒**：`/bell` 的两个调用点（回合结束、审批请求）此前只接了一个。

### 已知问题（不影响升级）

- **终端级完成通知（OSC 9 / 777）在本机实测无效**：插件所在的 nvim 以 `--embed`
  启动，其 stdout 是与宿主通信的管道，字节到不了终端。`/bell` 的响铃同样受影响。
  代码已放在正确方向（`io.stdout`），但接通需由持有 tty 的进程发射，**本版未完成**。
  已在 `rpc.lua` 标注 `NOT WORKING — UNRESOLVED`，不重复试错。

## v0.4.0 → v0.4.1（插件升级，零破坏）

> **结论先行**：只升插件即可，**不需要动宿主、不需要改 `cordis.patch.yml`**。
> peer 锚点从 `^0.1.5-rc.1` 改为 `^0.1.5-rc.2`，而该区间**仍接受
> 0.1.5-rc.1**（下界 rc.2、上界 `<0.2.0`），所以 rc.1 与 rc.2 宿主都可用。

### 升级步骤

```bash
# git 依赖：用 add 带新 tag 重写 ref
dsh plugin --profile nvim-tui add "kovey/dsh-nvim-tui#v0.4.1"

dsh --profile nvim-tui     # 重启生效
```

### 本版新增

- **`/plugin` 命令（新）**：市场目录之外的插件直装入口：
  `/plugin install <spec>`（npm 包名 / `owner/repo` / git URL）、
  `/plugin remove <spec>`、`/plugin list`。`/market` 只覆盖精选目录里的
  2140+ 插件，小众/私有插件搜不到时用这条。
  命令**不在** `TUI_COMMAND_WHITELIST` 内，agent 侧无法调用它。

### 本版修复

- **`/deps install` 不再全量跳过**：安装根探测补上 dsh 自带的 store
  （`<dshDir>/node_modules/@deepseek-ai/*`）与共享 store
  （`$DSH_HOME/profiles/node_modules`），并修掉一处候选根层级错误
  （旧写法展开成 `…/node_modules/node_modules/…`，永不命中）。
  另把「定位不到安装根」与「包确实不存在」区分开，提示不再误导。
- **e2e 无凭证时不再假报 PASS**：判定排除用户回显与注入上下文，并补中文
  `未检测到 API key` 标记（此前只认英文，中文宿主漏判）。
  同时修掉一处反向缺陷：以 `· ` 项目符号作答的正常回合曾被整段误判为
  「无助手内容」而 FAIL。

### 从源码开发时

```bash
npm run check          # tsc 双 tsconfig + 架构/域操作门禁
npm run smoke          # 无头冒烟（含 e2e 判定与安装根候选的回归断言）
npm run e2e -- "你好"  # 真机 e2e（需凭证：本机 API key 在 ~/.zshrc，需先 source）
npm run i18n:report    # i18n 漂移报告
```

---

## 宿主 0.1.5-rc.1 → 0.1.5-rc.2（零破坏）

> **结论先行**：这次宿主升级**不需要任何插件代码改动**。rc.1 与 rc.2 的
> 发布包**运行时代码与类型面逐字节相同**，差异只有版本号与 peer 区间。

### 为什么是零破坏（核实方法可复现）

按仓库既有约定（"双版本 tarball diff + scratch 宿主真机 e2e"）逐层核对：

```bash
# 1) 取两版全部 15 个 @deepseek-ai 包的 tarball
#    https://registry.npmjs.org/@deepseek-ai/<pkg>/-/<pkg>-<ver>.tgz
# 2) 逐文件 sha256 比对
```

核对结果（15 个包 / 212 个文件）：

| 项 | 结果 |
|---|---|
| 文件内容逐字节相同 | **197** |
| 仅版本号变动（均为 `package.json`） | **15** |
| 运行时代码 / `lib/types/*.d.ts` 差异 | **0** |
| 仅单侧存在的文件 | **0** |

`package.json` 的差异也只是 `version` 字段与内部 peer/依赖区间
（`^0.1.5-rc.1` → `^0.1.5-rc.2`）；忽略键序后**全部内容等价**，无依赖增删。

官方侧同样印证：release notes 只列两项 **web UI** 体验优化（消息反馈弹窗
确认、交付文件卡片排版与图标），commit 区间 `dsh-v0.1.5-rc.1...dsh-v0.1.5-rc.2`
仅 4 个提交，非 `package.json` 的改动全部落在 `apps/web/tests/*` 与
`packages/client/*`（Web 客户端 React 组件，不随 npm 包发布）。

### 升级步骤

```bash
# 1) 升级宿主（rc.2 目前挂在 next dist-tag 上）
npm i -g @deepseek-ai/dsh@next
dsh --version                      # 期望 0.1.5-rc.2

# 2) 依赖树对齐（仅从源码开发时需要）
cd <本仓库> && npm install         # peer 锚点已改为 ^0.1.5-rc.2
```

> ⚠️ **`rc.2` 是预发布版，不是稳定版**。npm 的 `latest` dist-tag 仍停在
> `0.1.0-rc.6`，`0.1.5-rc.2` 只挂在 `next` 上 —— 安装时必须显式 `@next`，
> 否则会装到旧的 `latest`。

### 兼容性说明

- **peer 区间**：`^0.1.5-rc.2` 本身**仍接受** `0.1.5-rc.1`（以及 rc.3、
  最终 0.1.5）—— 语义化版本里 `^0.1.5-rc.N` 的下界是 `0.1.5-rc.N`，
  上界是 `<0.2.0`。因此 rc.1 宿主不会被这次锚点变更拒之门外。
- **无需回滚预案**：两版代码同构，升/降级只影响宿主版本号本身。
- **会话日志**：rc.2 **没有**引入新的日志格式变更，V3 迁移结论与 rc.1 相同。

---

## v0.3.4 → v0.4.0（含宿主 0.1.2-rc.1 → 0.1.5-rc.1）

> **版本说明**：原计划的 `v0.3.5` 未单独打标签发布，其内容并入 v0.4.0。
> v0.4.0 的 peer 依赖锚点是 **`^0.1.5-rc.1`**：与 0.1.2-rc.1 宿主**不混用**
> （0.1.2 宿主请留在 v0.3.4）。

### 必须做的三步

```bash
# 1) 升级宿主（next dist-tag 当前即 0.1.5-rc.1）
npm i -g @deepseek-ai/dsh@next
dsh --version                      # 期望 0.1.5-rc.1

# 2) 升级插件到 v0.4.0（git 依赖用 add 带 tag，见文首说明）
dsh plugin --profile nvim-tui add "kovey/dsh-nvim-tui#v0.4.0"

# 3) 依赖树对齐（v0.4.0 起 devDependency/lockfile 也锚定 0.1.5-rc.1；
#    只有从源码开发才需要）
cd <本仓库> && rm -rf node_modules package-lock.json && npm install

dsh --profile nvim-tui             # 重启生效（HMR 不足以换掉 peer 依赖）
```

### 行为变化（升级后你会看到）

- **会话日志迁移到 V3**：宿主首次启动会迁移既有日志；`nvim-tui` 的历史/恢复/
  分叉消费面已随迁（旧日志仍可读，但**不要**用旧版插件读新日志）。
- **默认模型换代**：新会话默认 `deepseek-flash`（自带 image 模态）；识图候选
  优先 `deepseek-flash`，并对目录中任意 image 模态模型兜底。
- **`/rewind` 在新宿主降级**：0.1.5-rc.1 移除了 `session.truncate`，命令改为
  明确提示不可用；规避方式：`/fork` 派生新会话，或留在 0.1.2 宿主。
- **待办清单纪律默认开启**：每个 agent 作用域注入常驻 system-prompt 段落 +
  `agent/pre-step` 逐步提醒（每回合最多 3 条）。关闭方式：
  `config.todoGuard: false` 或环境变量 `DSH_NVIM_TUI_TODO_GUARD=0`。
- **`/difficulty` 更严格**：档位模型切换前会做目录（`listModels`）与
  `reasoningEffort` 兼容校验，不匹配时跳过并提示，而不是让回合报适配器错误。
- **`/theme`、`/density` 偏好持久化**到 `$DSH_HOME/dsh-nvim-tui-state.json`
  （与"上次活跃会话"同一文件）；`/theme default` 现在会真正清除上一预设。
- **`/deps install` 真正可用**：此前因安装根解析错误而**恒为空操作**（宿主包在
  dsh 安装根的 `node_modules` 下，旧实现只查 profile 根）；同时 `pnpm` 版本探测
  修复。装配后按运行 profile 写入，等待热重载，必要时自动重启。
- **`/locale zh|en` 双向**：en 模式覆盖已补全（628 键 / 0 未翻译 / 0 死键），
  且切回中文可用（此前在 en 启动后无法还原）。

### 从源码开发时新增的门禁

```bash
npm run check          # src + scripts 双 tsconfig（TypeScript 严格性已拉满）+ 架构/域操作门禁
npm run smoke          # 无头冒烟（含 0.1.5 双宿主兼容断言）
npm run i18n:report    # i18n 漂移报告（死键 / 未翻译 / 未包装字面量）
```

TypeScript 严格性：`strict` + `noUnusedLocals/Parameters` +
`noUncheckedIndexedAccess` + `noPropertyAccessFromIndexSignature` +
`exactOptionalPropertyTypes` + `verbatimModuleSyntax` + `noImplicitOverride` +
`noFallthroughCasesInSwitch` + `noImplicitReturns` + `allowUnreachableCode:false`。
宿主边界用**条件展开**表达"缺省 ≠ 显式 undefined"。

### 宿主侧破坏性变更（插件已适配，供排查用）

- **`ctx.sessions` 服务移除**：live 会话存储并入 `ctx.agents`（`agents.get/list`
  返回的 Agent 携带 `.session`）。TUI 注入面改为 `['agents','agentDefaultModel']`
  并自建 sessions 适配器。
- **Session 生命周期 / V3 日志**：`sessionPersistence` 改为 `list()`（快照
  `{header,revision,…}`）+ `open(id,'read').read()` 的 SessionHandle 模型；
  surface replace 拼写改为 `startSeq/endSeq`；新增 `system/message` 事件。
  TUI 的会话历史 / 子代理冷读 / 自愈修复全部随迁。
- **subagents 续聊**：符号键 `queueSubagentPrompt` 移除，改为公开
  `subagents.prompt({requestId, parentSessionId, childSessionId,
  mode:'continuable', delivery:'queue'|'steer', content}, signal)`
  （旧宿主仍走符号键路径兼容）。
- **默认模型换代**：新会话默认 `deepseek-flash`（DeepSeek-V41-Flash，自带
  image 模态）。

```bash
npm i -g @deepseek-ai/dsh@next   # next dist-tag 现为 0.1.5-rc.2（rc.1 亦可）
dsh --version                    # 应输出 0.1.5-rc.2（运行中的进程需重启生效）
# 插件侧（git 依赖）：dsh plugin --profile <name> add "kovey/dsh-nvim-tui#<tag>"
```

> 当前 `next` dist-tag 已从 0.1.5-rc.1 前进到 **0.1.5-rc.2**；两者对本插件
> 等价（逐字节同代码），rc.2 的锚点更新见文首
> [宿主 0.1.5-rc.1 → 0.1.5-rc.2](#宿主-015-rc1--015-rc2零破坏)。

> 会话日志由宿主自动迁移到 V3 格式（旧文件保留）；升级后的会话不支持降级
> 读取，回退宿主版本前请先导出需要保留的会话。

---

---

# 历史指南：dsh 0.1.2-alpha.5 → 0.1.2-rc.1

dsh-nvim-tui v0.2.14 将 peer 依赖锚点抬升至 **`^0.1.2-rc.1`**。升级前已做
全量 API 核对：rc.1 与 alpha.5 的类型面**逐文件零差异**（dsh-agent /
dsh-llm / dsh-tools / dsh-session 等 14 个包的 lib/types 全部 diff 为空），
TUI 消费的宿主服务方法（jobs.onJobsChanged/onJobDone、subagents.listChildren、
workspaceRegistry、agentPresets、permissionPresets、fileReferences、settings、
sessionQuery、messageFeedback put/list/delete、goals get/create/pause/resume/
complete/clear、tools.schemas、pluginInventory.list、agentDefaultModel
currentSelection/saveSelection 等）逐一在 rc.1 定义中存在且签名一致。
真机验证：rc.1 宿主冷启动零错误 + 真实模型 e2e 回合 PASS。

升级步骤：

```bash
npm i -g @deepseek-ai/dsh@next   # next dist-tag 即 0.1.2-rc.1
dsh --version                    # 应输出 0.1.2-rc.1（运行中的进程需重启生效）
# 插件侧（git 依赖）：dsh plugin --profile <name> add "kovey/dsh-nvim-tui#<tag>"
```

---

# 历史指南：dsh 0.1.2-alpha.4 → 0.1.2-alpha.5

dsh-nvim-tui v0.2.14 将 peer 依赖锚点抬升至 **`^0.1.2-alpha.5`**。本次升级
对 TUI 消费面**零破坏**（alpha.5 的 SessionSeq 移除 `Session.events` 等破坏
性变更在 v0.2.12 已适配完成），主要收益：

- **损坏会话日志官方修复**：持久化扫描器遇到 seq gap 时保留连续前缀并
  持久化截断修复（不再硬失败）——TUI 的历史恢复本地兜底已随之移除；
- 官方识图模型目录（`deepseek-v4-flash-vision-exp`，text+image）进入
  dsh-llm-deepseek 默认目录，TUI 图片消息自动切换该模型处理；
- jobs 服务补齐 `onJobsChanged`/`onJobDone` 观察者（状态栏后台任务徽章）。

升级步骤：

```bash
npm i -g @deepseek-ai/dsh@alpha
dsh --version        # 应输出 0.1.2-alpha.5（运行中的进程需重启生效）
# 插件侧（git 依赖）：dsh plugin --profile <name> add "kovey/dsh-nvim-tui#<tag>"
```

---

# 历史指南：dsh 0.1.2-alpha.3 → 0.1.2-alpha.4

> **修正（v0.2.12 之后）**：下文"无破坏性变化 / nvim-tui 消费面零改动适配"
> 的结论有误——alpha.4 的 SessionSeq 品牌化重构同时移除了 `Session.events`
> 公共属性，v0.2.12 在恢复旧会话时会抛
> `TypeError: Cannot read properties of undefined (reading 'length')`，
> `/fork` 亦失效。已修复：历史恢复等 7 处消费改走 `snapshotEvents()`
> （alpha.3 `events` 兜底），`/fork` 重写为 alpha.4 官方种子契约
> （`seed` + `inheritedEventCount` + `meta.isSeeded`），真机恢复旧会话
> 验证通过。升级插件请用含该修复的版本。

dsh-nvim-tui v0.2.12 全面适配 DeepSeek Harness **v0.1.2-alpha.4**。逐包 diff
结论：

- **父子代理双向通信（核心变化）**：`followup`（父→子）与 `reportFrom`
  （子→父，alpha.3 的 `subagent-report` source + `SubagentReportOptions`
  已被移除）合并为通用 **`sendMessage(sender, targetId, …)`**——相邻 Agent
  互发消息，Steer 语义（运行中目标在最近步界接收、空闲目标起新回合）；
  source 统一为 `agent-message`；`queuePrompt` 供宿主侧人类消息入队。
  标准子代理提示词改为指示子代理 `send_message({ agent_id, message })`
  把结果发回父代理（父代理不自动接收子代理转录/工具输出/推理）。
- **SessionSeq 品牌化重构**：session 事件序列号全线改为 branded number
  （`SessionSeq`/`SessionLogOffset`/`OptionalSessionSeq`），`seedLength` →
  `isSeeded` + `inheritedEventCount`，且 `Session.events` 公共属性被移除
  （改用 `snapshotEvents()` / `ownEvents()` / `eventAt()`）。nvim-tui 的
  历史恢复 / 分叉消费面需相应适配（见 CHANGELOG 未发布条目）。
- 其余家族包为配套重构（invariant 模块归并、typert host 调整）。

**无破坏性变化**（nvim-tui 消费面零改动适配）；peer 依赖锚点抬升至
`^0.1.2-alpha.4`，版本横幅 0.2.12。新增功能面：子代理消息高亮渲染 +
子代理文件修改实时 diff 同步到父聊天区（见 CHANGELOG）。

## 升级步骤

```bash
# 1. 升级宿主
npm i -g @deepseek-ai/dsh@alpha
dsh --version        # 应输出 0.1.2-alpha.4（首次启动 profile 时共享 store
                     # 自动抬升到 alpha.4；运行中的进程需重启生效）

# 2. 更新 nvim-tui 插件
dsh plugin --profile nvim-tui add "kovey/dsh-nvim-tui#<tag>"
# 或固定版本
dsh plugin --profile nvim-tui add "kovey/dsh-nvim-tui#v0.2.12"

# 3. cordis.patch.yml 无需改动——alpha.4 未新增/删除 loader entry，
#    alpha.3 时代的装配行（含 web-app 5 服务补全）原样可用。
```

## 验证

```bash
cd <仓库>
npm run check && npm run build && npm run smoke
npm run e2e -- "请只回复两个字：就绪"
```

**判定标准**：e2e 输出 `E2E PASS`，dump 内 `── turn ──` 与 `── turn end ──`
之间有真实助手回复（alpha.4 真机实测通过）。

**回滚**：`npm i -g @deepseek-ai/dsh@0.1.2-alpha.3`，插件退回
`kovey/dsh-nvim-tui#v0.2.11`。

---

# 历史指南：dsh 0.1.2-alpha.2 → 0.1.2-alpha.3

dsh-nvim-tui v0.2.11 全面适配 DeepSeek Harness **v0.1.2-alpha.3**。alpha.3 是
全家族（40+ 包）的**协同版本号抬升**，逐包 diff 结论：

- **19 个核心包**（dsh-agent / dsh-llm / dsh-tools / dsh-session /
  dsh-user-approval / dsh-code-runtime / dsh-scope / dsh-system-prompt /
  dsh-typert-protocol / dsh-typert-registry / dsh-brand / dsh-timeout /
  dsh-util-crypto / dsh-util-values …）`lib/` **与 alpha.2 逐字节相同**，仅
  package.json 版本号与依赖范围抬升；
- **dsh-session-projection**：行为微调——change feed 只在某单元 raw view
  按 `Object.is` 变化时通知（原来是每次 state 引用变化都通知，语义收敛，
  纯去重、非破坏）。nvim-tui 只读 `stateOf()`，不受影响；
- **dsh-attachment**：新增浏览器上传 API `admitPromptContent` +
  `PromptContentPart` / `AdmittedPromptContentPart` 类型（纯增量）。
  nvim-tui 用到的 `saveImage()` 未变；
- **dsh-invariants**：仅 README 修订。

**结论：无破坏性变化**，nvim-tui 源码零改动即可适配——本次变更只有 peer
依赖锚点抬升（`^0.1.2-alpha.2` → `^0.1.2-alpha.3`）、版本横幅（0.2.11）
与真机验证。

## 升级步骤

```bash
# 1. 升级宿主（alpha dist-tag 当前即 0.1.2-alpha.3）
npm i -g @deepseek-ai/dsh@alpha
dsh --version        # 应输出 0.1.2-alpha.3
# 首次启动任意 profile 时 boot 会把共享 store（~/.dsh/profiles/node_modules）
# 抬升到 alpha.3；正在运行的 dsh 进程仍在内存里跑旧代码，需重启才生效。

# 2. 更新 nvim-tui 插件（发布版）
dsh plugin --profile nvim-tui add "kovey/dsh-nvim-tui#<tag>"
# 或固定版本
dsh plugin --profile nvim-tui add "kovey/dsh-nvim-tui#v0.2.11"

# 3. 无需修正 cordis.patch.yml —— alpha.3 未新增/删除 loader entry，
#    旧 profile 的 patch 原样可用（与 alpha.2→alpha.3 的零破坏结论一致）。
```

## 4. 推荐：profile 装配补全（激活 TUI 已有功能）

v0.2.11 的功能对比核查确认 5 个官方宿主服务是 **dsh-web-app bundle 独有**、
nvim-tui 宿主组合（dsh-base + dsh-nvim-tui）未装配的——runner 的消费面早已
实现，缺装配时对应功能空转。在 profile 的 cordis.patch.yml 追加即可（依赖
全部落在 dsh-base 已有的 storage / sessionQuery / sessionProjection 上，
无需额外行；包本体在共享 store 里已随宿主安装）：

```yaml
# /fb 消息反馈（此前提示"服务未装配"）
- insert:
    - id: message-feedback
      name: '@deepseek-ai/dsh-message-feedback'
      config:
        maxNoteBytes: 8192
# @ 提及的跨会话引用（此前静默失效）
    - id: session-reference
      name: '@deepseek-ai/dsh-session-reference'
# 状态栏 TTFT / tok-s 统计（此前投影单元不存在，永不显示）
    - id: session-stats
      name: '@deepseek-ai/dsh-session-stats'
# PTC 预设的 run_code 执行 seam（此前 /preset ptc 挂起不可用）
    - id: code-runtime
      name: '@deepseek-ai/dsh-code-runtime-worker-thread'
# 子代理独立模型选择设置
    - id: subagent-model-selection-settings
      name: '@deepseek-ai/dsh-tool-subagent/model-selection-settings'
```

装配后 headless 启动一次验证（alpha.2 起 boot 把 pending 条目视为致命错误，
能正常启动即证明全部激活）。

## 验证

```bash
cd <仓库>
npm run check && npm run build && npm run smoke
npm run e2e -- "请只回复两个字：就绪"   # 真机：全局 dsh (alpha.3) + nvim-tui profile
```

**判定标准**：e2e 输出 `E2E PASS`，dump 里 `── turn ──` 与 `── turn end ──`
之间有真实助手回复（alpha.3 真机实测通过）。

**回滚**：`npm i -g @deepseek-ai/dsh@0.1.2-alpha.2`，插件退回
`kovey/dsh-nvim-tui#v0.2.10`。

---

# 历史指南：dsh 0.1.1-rc.2 → 0.1.2-alpha.2

dsh-nvim-tui v0.2.7 全面适配 DeepSeek Harness **v0.1.2-alpha.2**。本指南覆盖
宿主升级、插件更新、profile patch 修正、第三方插件兼容、验证与回滚的全部步骤
（每一步均经真实环境实测）。以下内容保留作历史参考。

> **v0.2.8 重要更新（会话卡死 400 insufficient tool messages）**：见
> [§0. v0.2.8：修复工具调度器崩溃与已毒化会话的自愈](#0-v028修复工具调度器崩溃与已毒化会话的自愈)。
> 升级到 v0.2.8 后按该节清理 profile 中残留的第二份 `@deepseek-ai/dsh-tools`。
>
> **v0.2.9 补充**：崩溃后又发过消息的会话（历史中间夹杂用户消息）在
> v0.2.8 下仍会 400——v0.2.9 改为按 surface 位置外科修复（就地改写悬空
> tool-calls 的 assistant 消息并中和错位结果），直接升级到 ≥ v0.2.9 再
> 打开旧会话即可自愈。

## 0. v0.2.8：修复工具调度器崩溃与已毒化会话的自愈

**症状**：agent 调用工具（如 bash）后回合崩于
`Cannot read properties of undefined (reading 'prepare')`，此后该会话**每一
轮**都被 API 以 `An assistant message with 'tool_calls' must be followed by
tool messages responding to each 'tool_call_id'. (insufficient tool messages
following tool_calls message)` 400 拒绝，会话永久卡死。

**根因**：v0.2.7 及更早把 `@deepseek-ai/dsh-tools` 声明为**普通依赖**。pnpm
安装时把它 hoist 进 profile 的 `node_modules`，与宿主自带的 dsh-tools 形成
两份物理拷贝；loader 从 profile 解析 `tools` bundle entry → `tools` 服务用
插件副本构造，`dsh-agent-loop`（宿主副本）持有的 scheduler unique symbol
对不上 → 工具派发在 tool/call 已落盘后崩溃 → 悬空 tool_call 让历史永远
重放一条没有 tool 结果的消息 → API 永久 400（宿主编排层已知问题，社区
#1337/#1633/#1665/#1677/#1697/#1959 同签名）。

**修复**：

1. 插件升级到 **v0.2.8+**（dsh-tools 改为 optional peerDependency，不再把
   第二份拷贝带进 profile）：

   ```bash
   dsh plugin --profile <name> add "kovey/dsh-nvim-tui#<tag>"
   # 或固定版本
   dsh plugin --profile <name> add "kovey/dsh-nvim-tui#v0.2.8"
   ```

2. 清理旧版本残留的第二份拷贝（升级后仍会留在 profile 里）：

   ```bash
   cd ~/.dsh/profiles/<name>
   pnpm why @deepseek-ai/dsh-tools   # 确认谁在引入副本（应为"无"或仅宿主）
   pnpm dedupe                       # 收敛重复版本
   # 若 dedupe 后仍存在 node_modules/@deepseek-ai/dsh-tools 实体目录（非
   # 指向宿主的软链），删除后重装：rm -rf node_modules && pnpm install
   ```

   验证（`tui` profile 实测命令）：profile 的
   `node_modules/@deepseek-ai/dsh-tools` 应为**指向宿主安装的软链**
   （`~/.dsh/profiles/node_modules/…` 的共享 fallback），而不是 pnpm 装出的
   实体目录。

3. **旧会话自愈（无需重建）**：v0.2.8 打开会话时自动扫描并补写悬空
   tool_call 的合成错误结果（`TOOL_OUTCOME_UNKNOWN`），毒化历史重新配对，
   原会话继续可用；回合内再次崩溃时也会在回合末自动补写并提示根因。

## 版本对应（peer 范围不混用）

| dsh-nvim-tui | 宿主 dsh | peer 依赖范围 |
|---|---|---|
| **v0.2.7+** | **0.1.2-alpha.2**（npm `alpha` dist-tag） | `^0.1.2-alpha.2` |
| ≤ v0.2.6 | 0.1.1-rc.2（npm `latest`） | `^0.1.1-rc.2` |

> ⚠️ 不要混用：v0.2.7 的 user-questions 走 `user-questions/request` waterfall
> 事件（rc.2 宿主没有该事件，问答会静默失效）；`permission.current` 的传参
> 也不同（session vs events）。升级必须**宿主与插件同时**切换。

## 1. 升级宿主 dsh

```bash
npm i -g @deepseek-ai/dsh@alpha
dsh --version        # 应输出 0.1.2-alpha.2
```

- alpha.2 修复了 Node 24.0–24.11.1 的启动/HMR 问题。
- 正在运行的 dsh 进程（含 `dsh web` GUI）仍在内存里跑旧代码，需**重启**
  才生效。

## 2. 更新 nvim-tui 插件

```bash
# 直链开发 profile（依赖为 "dsh-nvim-tui": "link:<仓库路径>"）
git -C <仓库> pull && cd <仓库> && npm install && npm run build
# profile 直链 lib/，无需重装依赖

# 发布版（git 依赖必须带 --latest，否则 pnpm 不重新解析分支 HEAD）
dsh plugin --profile nvim-tui add "kovey/dsh-nvim-tui#<tag>"

# 或固定版本（git ref 语法，@version 会被 pnpm 当作别名报错）
dsh plugin --profile nvim-tui add "kovey/dsh-nvim-tui#v0.2.7"
```

## 3. 修正 profile 的 cordis.patch.yml

alpha.2 有两处组合层面的破坏性变化，旧 profile 的 patch 会启动失败或功能失效：

### 3.1 删除重复的 storage 行（启动崩溃）

alpha.2 的 **dsh-base 已自带 `storage` / `storage-json` / `storage-domain`**
三行。旧 patch 里照搬 dsh-web-app 配方的这四行（storage 三件套 + workspace）
会报 `duplicate loader entry id: storage`，整个 profile 起不来。

只保留 `workspace` 行（它依赖的 storageDomain 与 sessionPersistence 均由
dsh-base 提供）：

```yaml
# dsh 0.1.2-alpha.2 起 dsh-base 已自带 storage/storage-json/storage-domain
# 三行，patch 不得再重复 insert；workspace 行保留即可。
- insert:
    - id: workspace
      name: '@deepseek-ai/dsh-workspace'
```

### 3.2 删除失效的 shipped 预设根（/preset 功能）

旧注释「profile-boot 会自动追加 `dsh/config/agent-presets`」已过时——alpha.2
起 shipped 预设**随 `@deepseek-ai/dsh-agent-presets` 包自带**
（`includeShippedRoot` 默认开启，先于任何配置根）。patch 里显式写的
`roots: [{ path: '<dsh安装路径>/config/agent-presets/', trust: system }]`
指向的目录在 alpha.2 已不存在，整个 `roots` 配置应删除：

```yaml
- insert:
    - id: agent-presets
      name: '@deepseek-ai/dsh-agent-presets'
      config:
        default: standard
```

### 3.3 pending entry 致命化：补齐依赖行（启动崩溃）

alpha.2 的 boot 把「未激活（pending）的 loader entry」视为**致命错误**
（`plugin tree failed to load: 1 entry did not activate`），旧版本里
pending 插件只是静默不可用。典型症状：

```
Error: dsh: plugin tree failed to load: dsh: 1 entry did not activate
dsh-workspaces-adapter: pending (waiting for service: workspaceRegistry)
```

bundles 里有 `dsh-workspaces-adapter` 的 profile，patch 必须补上它依赖的
`workspace` 行（dsh-base alpha.2 已自带 storage 三件套与
sessionPersistence，只加这一行即可）：

```yaml
- insert:
    - id: workspace
      name: '@deepseek-ai/dsh-workspace'
```

排查方法：headless 启动一次（`DSH_NVIM_TUI_HEADLESS=1 dsh --profile <p>`），
日志里 `pending (waiting for service: X)` 指向缺哪个服务，就按同样方式补
提供 X 的官方行（行名可在 `dsh --profile <p> --dump-config` 的
`@deepseek-ai/dsh-base` 段里查）。

## 4. 第三方插件兼容性

按启动日志逐条排查 `does not provide an export named ...`：

- **dsh-context**：`< 0.38.5` 的版本 import 了 dsh-settings 已移除的
  `settingsNamespace` 导出 → `SyntaxError`。profile 的 package.json 改为
  `"dsh-context": "^0.38.5"` 后 `pnpm install --no-frozen-lockfile` 重装。
- 其他插件同理：报缺失导出就查该插件是否有适配 0.1.2 的新版本；没有则
  暂时从 bundles 移除该插件再逐次加回。

## 5. 验证

```bash
cd <仓库>
npm run check && npm run build && npm run smoke
npm run e2e -- "请只回复两个字：就绪"      # 默认走 PATH 的 dsh + nvim-tui profile
```

**判定标准**：e2e 输出 `E2E PASS`，且 dump 里出现真实助手回复（`── turn ──`
与 `── turn end ──` 之间有回复文本，不是 `⚠` 错误行）。

**安全试跑**（不污染真实 `~/.dsh`，升级宿主前先验证代码兼容性）：

```bash
# 1. scratch 安装 alpha 宿主
npm i --prefix /tmp/dsh-alpha @deepseek-ai/dsh@alpha

# 2. scratch DSH_HOME + 最小测试 profile
mkdir -p /tmp/dsh-a2-home/profiles/nvim-tui-a2
#    profile/package.json:
#      { "name": "dsh-profile-nvim-tui-a2", "private": true,
#        "dependencies": { "dsh-nvim-tui": "link:<仓库绝对路径>" },
#        "dsh": { "profile": { "bundles": ["@deepseek-ai/dsh-base", "dsh-nvim-tui"] } } }
#    profile 内再放 pnpm-workspace.yaml (packages: ['.']) 并 pnpm install
cp ~/.dsh/settings.yaml /tmp/dsh-a2-home/settings.yaml   # 复用模型配置

# 3. 用覆盖项跑 e2e
DSH_HOME=/tmp/dsh-a2-home \
DSH_BIN=/tmp/dsh-alpha/node_modules/.bin/dsh \
DSH_NVIM_TUI_PROFILE=nvim-tui-a2 \
npm run e2e -- "请只回复两个字：就绪"
```

（`DSH_BIN` / `DSH_NVIM_TUI_PROFILE` 是 v0.2.7 起 e2e 脚本支持的覆盖项；
macOS 没有 `timeout` 命令，e2e 超时用 `DSH_NVIM_TUI_E2E_TIMEOUT` 控制。）

## 6. 回滚

```bash
npm i -g @deepseek-ai/dsh@0.1.1-rc.2
dsh plugin --profile nvim-tui add "kovey/dsh-nvim-tui#v0.2.6"
```

并恢复 cordis.patch.yml 中被删除的行（storage 三件套 + 旧 shipped 预设根
roots 配置），重启 dsh 进程。


## /rewind 的宿主能力说明（v0.3.2+）

`/rewind`（回退到某条消息）依赖宿主 `dsh-session` 的 `session.truncate`
原语；当前宿主编排层未公开该符号，因此命令会提示「会话截断不可用」并
建议 `/fork` 派生替代。若宿主未来公开 truncate，本插件无需改动即自动
启用该路径（代码已按能力探测降级）。
