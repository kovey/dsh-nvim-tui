# dsh 0.3.0-rc.3 适配记录（rc.1 → rc.3）

> **结论先行**：rc.1 → rc.3 对 TUI 的消费面**没有 breaking**——devDependencies 的 14 个
> `@deepseek-ai/dsh-*` + `@deepseek-ai/cordis`（15 个 `@deepseek-ai/*`）中 13 个 `lib/` +
> `lib/types/` 与 rc.1 **逐字节一致**（12 个 `dsh-*` + `cordis` 4.2.0 → 4.2.1），
> `@deepseek-ai/dsh-tools` 与
> `@deepseek-ai/dsh-session-projection` 只有**注释**改动（文档链接路径）；`@deepseek-ai/cordis`
> 4.2.0 → 4.2.1 的 `lib/` 也逐字节一致，只有 `package.json` 的版本号与 peer/依赖 pin 变了。
> 唯一的**新增 API**在 `@deepseek-ai/dsh-user-questions`：阻塞提问的超时面
> （`user-questions/request` 新增 `timeout: { id }` 分支，`watchTimeout` / `holdTimeout`
> 两个服务方法，`QuestionTimeoutEvent` / `QuestionTimeoutId` 两个类型，错误码
> `ASK_TIMED_OUT` / `BAD_TIMEOUT`），是**增量**——不带 `timeoutMs` 的旧请求形状与语义不变。
> 依赖锚点前移：`devDependencies` 的 14 个 `@deepseek-ai/dsh-*` → `0.3.0-rc.3`、
> `@deepseek-ai/cordis` → `~4.2.1`（共 15 个 `@deepseek-ai/*`）；`peerDependencies`（`dsh-agent` / `dsh-llm` / `dsh-tools`）
> 与 `engines.dsh` **保持 `>=0.3.0-rc.1 <0.4.0`**（同时兼容 rc.1 与 rc.3 宿主），
> `engines.node` 不变 `^24.22.3 || >=26.13.1`。`package-lock.json` 按 Node 24.22.3 重生成：
> 只有 26 个 `@deepseek-ai/*` 条目变化（`tar` / `@types/node` 等其它依赖零漂移），重跑幂等。
>
> rc.3 的可见变化主要在 **Web / Desktop**：**Computer Use（CUA）默认启用**——原来的可选实验
> bundle `@deepseek-ai/dsh-cua-bundle` 退役，CUA 折进 `@deepseek-ai/dsh-web-app` 的
> `cua.patch.yml`（内置 `ui-cua` 设置行，`enabled` 默认 **true**，外加 runtime group），
> 旧 profile 由 `dsh-app-boot` 迁移补写 `ui-cua.config.enabled: true`。**CUA 的实时预览、
> 窗口边框 / 虚拟指针动画、应用授权倒计时、Plugins → Computer use 设置页都是 Web / Desktop
> 客户端面，TUI 不支持也不伪装**；CUA 的工具本体（`cua` / `cua_run_code`）就是普通工具调用，
> TUI 走通用工具卡，不需要特判。隔离 rc.3 宿主的最小 profile headless 启动 **exit 0**、
> rc.3 path-mapped 类型检查 **exit 0**。rc.3 唯一的 TUI 消费面新增 API——`dsh-user-questions`
> 的超时面——**TUI 已接入两条路径**：
> - **blocking `timeout.id` + `watchTimeout` / `holdTimeout`**：带 `timeout.id` 且带 `agent`
>   （能 watch）的提问显示倒计时行与 `[h] 保持`，按 `h` 调 `holdTimeout` 并显示「已保持（不会
>   超时）」；超时到期 / 请求 abort 时 runner 先调 `questions_close_silent()` 静默关闭浮窗再推进
>   队列；无法 watch（无 `agent` / 无 `watchTimeout`）时不显示超时 UI 与无效的 `[h]`。
> - **timed `wait: { callId, timed: true }` + `attachWait`**（`ask_user_question` 带 `timeout>0`
>   的前台等待）：TUI 打开 `attachWait(agent, callId, signal)` 并保持流打开（claim：暂停宿主
>   deadline），首帧 `{ remainingMs }` 驱动同一倒计时（`mode: 'timed'`）；按 `h` 保持 claim
>   （不调 `holdTimeout`）并停表显示「已保持（不会超时）」；倒计时到 0 且未 hold 时发
>   `dsh-questions-timeout-expired` → runner abort attach 流**释放 claim** → 宿主按自身 deadline
>   结算 pending → 请求 signal abort → 静默关闭浮窗（显示 `等待超时…`，不留 `0:00`）；回答 /
>   取消 / 请求 abort 时 abort attach 流并清理；`attachWait` 缺失 / 抛错 / 无首帧 / 无 `agent`
>   降级为旧界面；blocking 到 0 不通知、旧请求（无 `timeout` / `wait`）行为完全不变
>   （见下「已实现：user-questions 超时 UI」）。
>
> **rc.5 真机验证另见**（v0.7.2）：在真实 `nvim-tui` profile 的 rc.5 等价副本
> （`node_modules/.probe-030rc3/rc5-verify`）上验证了服务装配（`worktrees` / `mcpManager` /
> `connectors` PRESENT）、headless 启动 exit 0 与真实 TUI 会话命令级 E2E（`/worktree
> new|list|exit`、`/changes stage|commit`、`@` 插件候选、`/mcp import` 扫描候选、
> `/mcp login|logout` 不存在 server 报错、`/import deepseek` 无工作区提示）；真实 DeepSeek
> 账号导出导入、MCP OAuth 授权**成功**、Codex / Claude 配置真正导入、子代理 `/model` 命令级
> E2E 仍未验证。本文件的支持矩阵仍只描述 **rc.3**；rc.5 记录见
> [CHANGELOG v0.7.2](../CHANGELOG.md) 与 [UPGRADE v0.7.1 → v0.7.2](../UPGRADE.md)。

- 适配日期：2026-12-17
- 目标宿主：`@deepseek-ai/dsh@0.3.0-rc.3`（npm）
- 对照宿主：`0.3.0-rc.1`（`node_modules/.probe-030rc1`；上一份适配记录见
  [RC1-ADAPTATION.md](./RC1-ADAPTATION.md)）
- Node 要求：不变 `^24.22.3 || >=26.13.1`；本次验证全部在 Node **24.22.3**（npm 11.19.1）上完成
- 被测 TUI：`dsh-nvim-tui` `0.7.0`（工作区 `npm run build` 后 `npm pack` 的打包产物；验证在
  bump 前的 `0.7.0` 工作树上完成，适配内容随 **v0.7.1** 发布）
- 隔离 probe：`node_modules/.probe-030rc3/`（本地诊断产物，被 `.gitignore` 忽略，不入库）

## 支持范围

| 面 | rc.3 上的状态 | 说明 / 证据 |
|---|---|---|
| `dsh --version` | ✅ 已验证 | 隔离安装 rc.3：输出 `0.3.0-rc.3`，exit 0 |
| 隔离宿主包面 | ✅ 已验证 | `node_modules/.probe-030rc3`：378 个 `@deepseek-ai/dsh-*` **全 rc.3**、`@deepseek-ai/cordis` **4.2.1**（另有 `cordis-plugin-*` 1.2.1 ×3 / timer 1.3.1、`cosmokit` 1.10.1、`schemastery` 3.20.1）；`@deepseek-ai/dsh-cua-bundle` 已从包集退役 |
| TUI 进程 headless 启动（rc.3 宿主 + rc.3 peer 全绑定，**最小 profile**） | ✅ 已验证 | 最小 profile（`@deepseek-ai/dsh-base@0.3.0-rc.3` + `dsh-nvim-tui@0.7.0` 打包产物，`--legacy-peer-deps` 安装）headless `exit 0`；dump 有 banner `dsh-nvim-tui 0.7.0 (build …)` / 会话 / statusline / 首次启动引导；错误日志 `boot-complete` → `quit code=0` → `nvim-exit code=0` |
| TUI 运行时 peer 解析 | ✅ 已验证 | profile 闭包 142 个 `@deepseek-ai/*` 包：136 个 rc.3（`dsh-base` 精确 pin + 传递依赖）；`cordis` 由安装（probe）前缀解析到 `4.2.1`（与 rc.1 验证同一条 hoist 路径）；`npm ls --depth=0` 只有 `@deepseek-ai/dsh-base@0.3.0-rc.3` 与 `dsh-nvim-tui@0.7.0` |
| rc.3 类型编译（`src/` 对 rc.3 声明） | ✅ 已验证 | `tsc -p node_modules/.probe-030rc3/tsconfig.rc3.json --noEmit` exit 0，0 输出（10 个 path 映射 —— 与 rc.1 探针相同的 9 个 `@deepseek-ai/*` 入口，加上 rc.3 新增的 `@deepseek-ai/dsh-user-questions` 类型入口） |
| 依赖锚点（dev / lock） | ✅ 已完成 | dev 14 个 `@deepseek-ai/dsh-*` = `0.3.0-rc.3` + `@deepseek-ai/cordis` = `~4.2.1`（共 15 个 `@deepseek-ai/*`）；peer / `engines.dsh` 保持 `>=0.3.0-rc.1 <0.4.0`；`package-lock.json` 锁内 23 个 `dsh-*` 全 rc.3、cordis 4.2.1，无 rc.1 条目；`npm ci` 校验 exit 0；重跑 `--package-lock-only` 幂等（sha256 一致） |
| TUI 消费面 breaking 适配 | ✅ 无需改代码 | rc.1 → rc.3 的 14 个 `@deepseek-ai/dsh-*` + `cordis`（15 个 `@deepseek-ai/*`）中只有 `dsh-tools` / `dsh-session-projection` 有改动，且**只有注释**（见下「API diff」）；`tools.getAll`、`getProjectionsFromCache`、`probeFromClient` 的 rc.1 适配面在 rc.3 逐字节一致 |
| user-questions 阻塞超时 UI（`timeout.id` 倒计时 / `h` hold） | ✅ 已实现（smoke 覆盖） | TUI 的 `user-questions/request` 处理器在请求带 `timeout.id` **且带 `agent`** 时调 `userQuestions.watchTimeout(agent, id, signal)`，浮窗显示 `超时倒计时: m:ss` 行与 `[h] 保持` 页脚提示；按 `h` 走 `dsh-questions-hold` → `holdTimeout(agent, id)`，返回 `true` 才切到「已保持（不会超时）」，返回 `false` 不误报；回答 / 取消 / 请求 `signal` abort 时 abort watcher，**超时到期 / 请求 abort 取消队首时先调 `questions_close_silent()` 静默关闭浮窗再推进队列**（不误发 answered / cancelled 去结算下一个队首，正常回答 / 取消不额外静默关闭）；`userQuestions` 服务或 `watchTimeout` 缺失、方法抛错、请求不带 `agent`（无法 watch）时不设置 timeout 状态 → 降级为旧界面（不崩，不显示无效的 `[h]` 提示 / 键位）；`holdTimeout` 缺失时只显示倒计时；无 `timeout` 的旧请求路径、行与 keymap 完全不变。见下「已实现」与验证边界 |
| user-questions timed wait UI（`wait: { callId, timed: true }` + `attachWait`） | ✅ 已实现（smoke 覆盖） | 宿主对 `ask_user_question` 的 `timeout>0` 前台等待下发 `wait: { callId, timed: true }`（不带 `timeout.id`）。TUI 处理器在 `wait.callId` 有效 + `wait.timed === true` **且带 `agent`** 时调 `userQuestions.attachWait(agent, callId, signal)` 并**保持流打开**（打开即 claim，暂停宿主 deadline）；**首帧** `{ remainingMs }` 才设置 timeout 状态（`mode: 'timed'`、`canHold: true`）→ 同一套 `超时倒计时: m:ss` + 本地每秒递减；按 `h` **不调 `holdTimeout`**、保持 attach 流打开（claim 不释放）、标记 held 并停表 → 「已保持（不会超时）」，回答仍正常返回 answers；倒计时到 0 且未 held 时 Lua 发 `dsh-questions-timeout-expired` → runner abort attach 流（**释放 claim**）→ 宿主按自身 deadline 结算 pending → 请求 `signal` abort → 复用 `abortQuestions` / `questions_close_silent()` 静默关闭浮窗（行显示 `等待超时…`，**不留 `0:00`**）；回答 / 取消 / 请求 `signal` abort 都会 abort attach 流并清理；`attachWait` 缺失 / 抛错 / 无首帧 / 无 `agent` 时不设置 timeout 状态 → 降级为旧界面（不崩，无无效 `[h]`）；blocking `timeout.id` 路径与无 `wait` 的旧请求完全不变（blocking 倒计时到 0 不发该通知）。见下「已实现」与验证边界 |
| CUA 默认启用（宿主 / Web 组合面） | ❌ 非 TUI 能力 | rc.3 把 CUA 折进 `@deepseek-ai/dsh-web-app` 的 `cua.patch.yml`（`ui-cua` 行 `enabled` 默认 `true` + `cua-runtime` group）；`dsh-cua-bundle` 退役；`dsh-app-boot` 的 `migrateCuaBundle()` 把旧 profile 的 `dsh-cua-bundle` 换成内置 `ui-cua` 行并写 `config.enabled: true`。**最小 TUI profile 只挂 `dsh-base` + `dsh-nvim-tui`，不挂 `ui-cua`**，所以 TUI 组合下没有 CUA 运行时，也没有 CUA 开关 |
| CUA 工具（`cua` / `cua_run_code`） | ✅ 通用支持（TUI 无特判） | 在挂了 CUA provider 的宿主上它们就是普通工具调用（`dsh-cua` 注册 `cua` 全局对象与 `cua_run_code`）；TUI 走通用工具卡 / PTC 子调用渲染，不需要为 CUA 写特例。**没有**在 rc.3 宿主上亲测 CUA 工具（见「未覆盖」） |
| CUA 实时预览（自动化窗口画面）、窗口边框 / 虚拟指针动画 | ❌ 非 TUI | `dsh-frame-forwarding` / `dsh-app-cast`（画面转发到 Web 客户端）与 `dsh-cua-animations`（macOS/Windows 原生 overlay 进程画边框与虚拟光标）都是客户端 / 原生层能力；开关注释在 Web 客户端「Plugins → Computer use → Preferences」（`blockPreview` / `blockAnimations`） |
| CUA 应用授权倒计时（`approvalTimeoutMs`，默认 30000） | ❌ 非 TUI | rc.3 新增；`dsh-cua` README：应用 / 系统输入授权在**挂载 `ui-cua` 的 profile（如 Web / Desktop）**里倒计时，其它组合无限等待；TUI 组合不挂 `ui-cua`，故不适用；TUI 自己的审批浮窗是既有实现 |
| CUA 首次使用引导、Plugins → Computer use 设置页、应用权限面板、Session panel 的 Computer use 活动行 | ❌ 非 TUI | 全是 Web 客户端 UI 面（`dsh-cua/client.js`、`dsh-client-ui-session-panel` 活动行） |
| CUA Windows provider（`@deepseek-ai/dsh-cua-windows`） | ❌ 非 TUI / 平台相关 | 是 `dsh-web-app` 的 `optionalDependencies`，macOS 安装闭包里不存在；平台原生能力，与 TUI 无关 |
| 真实模型对话 | ❌ 未验证 | 隔离 `DSH_HOME` 无凭据（未设 `DEEPSEEK_API_KEY`），dump 是首次启动引导；**不声称** rc.3 上跑过真模型 |
| 子代理 / AgentTeam / worktree / MCP 的能力级真机 smoke | ⚠️ 未在 rc.3 上逐项重跑 | 这些包的 `lib/` 在 rc.1 → rc.3 之间**逐字节一致**（`dsh-agent` / `dsh-session` / `dsh-tools` 等，见 `evidence/api-diff.txt`），能力基线仍是更早的 rc 版本；smoke 里对应的是结构化桩 |
| 完整 profile（`engineering-suite` / `chat-interaction` 等） | ⚠️ 未验证 | 只验证了最小 profile；完整 profile 在 rc.3 上的 peer 全绑定未做 |
| Web / Desktop 的其它 rc.2 / rc.3 变化（插件管理、轨迹页、审批卡、user-questions 卡等客户端 UI） | ❌ 非 TUI | `dsh-client-ui-*` 包的改动都是 Web 客户端面；TUI 有自己的渲染实现 |

## 依赖锚点变更

| 位置 | 之前（rc.1 锚点） | 现在（rc.3 锚点） |
|---|---|---|
| `devDependencies` 的 14 个 `@deepseek-ai/dsh-*` | `0.3.0-rc.1` | `0.3.0-rc.3` |
| `devDependencies["@deepseek-ai/cordis"]` | `~4.2.0` | `~4.2.1`（与上面 14 个 `dsh-*` 合共 15 个 `@deepseek-ai/*`） |
| `peerDependencies`（`dsh-agent` / `dsh-llm` / `dsh-tools`） | `>=0.3.0-rc.1 <0.4.0` | **不变**（兼容 rc.1+ rc.3） |
| `engines.dsh` | `>=0.3.0-rc.1 <0.4.0` | **不变** |
| `engines.node` | `^24.22.3 \|\| >=26.13.1` | **不变**（与 rc.3 dsh 的 `engines` 逐字一致） |
| `package-lock.json` | rc.1 条目 + cordis 4.2.0 | 23 个 `dsh-*` 全 rc.3 + cordis 4.2.1；其余依赖零变化 |

`package-lock.json` 的更新方式（Node 24.22.3 / npm 11.19.1）：

```bash
# 1) 直接 npm install --package-lock-only 会在旧 lock 的 rc.1 peer 树上 ERESOLVE；
#    这里从旧 lock 里只摘掉 @deepseek-ai/* 条目再解析，等价于"只重解这批包"：
#    结果只有 26 个 @deepseek-ai/* 条目变化，tar / @types/node / ansi-regex 等不漂移。
# 2) 命令（在仓库根、Node 24.22.3 下）：
npm install --package-lock-only --ignore-scripts --no-audit --no-fund
```

- 锁内 4 处 `0.3.0-rc.1` 字符串都是**有意保留的范围**（root 的 `engines.dsh` 与 3 条
  `peerDependencies`），不是残留。
- 同一命令重跑后 lock sha256 不变（幂等）；在 scratch 目录用该 lock +
  `package.json` 跑 `npm ci --ignore-scripts` exit 0（新增 75 包，`@deepseek-ai/*` 26 个：
  23 个 rc.3 + cordis 4.2.1 + cosmokit 1.10.1 + schemastery 3.20.1）。
- 本机 `node_modules` **未** 重装（只更新 lock，不跑 `npm ci`）：根 `node_modules` 仍是旧
  拷贝，`npm run check` / `npm test` 的 rc.3 声明验证走下面的 path-mapped 探针。

## 验证环境与复现

```bash
export PATH="$HOME/.nvm/versions/node/v24.22.3/bin:$PATH"   # Node 24.22.3 / npm 11.19.1

# 隔离宿主（仓库内前缀，不污染全局；/tmp 缓存）
mkdir -p node_modules/.probe-030rc3/node_modules
npm --cache /tmp/dsh-npm-cache --prefix node_modules/.probe-030rc3 \
  install @deepseek-ai/dsh@0.3.0-rc.3 --no-audit --no-fund
node_modules/.probe-030rc3/node_modules/.bin/dsh --version   # → 0.3.0-rc.3，exit 0

# rc.3 path-mapped 类型检查（除 dsh-user-questions 外与 rc.1 探针同一组映射）
node_modules/.bin/tsc -p node_modules/.probe-030rc3/tsconfig.rc3.json --noEmit   # exit 0

# 打包当前 TUI（先 npm run build）并构建最小 profile（dsh-base@0.3.0-rc.3 + dsh-nvim-tui）
npm pack --cache /tmp/dsh-npm-cache --pack-destination node_modules/.probe-030rc3
bash node_modules/.probe-030rc3/evidence/runtime/build-profile.sh   # added 362 packages

# headless 启动（rc.3 宿主，DSH_HOME 用 scratch home）
bash node_modules/.probe-030rc3/evidence/runtime/run-boot.sh          # EXIT_CODE:0
```

证据文件（都在 `node_modules/.probe-030rc3/` 下，本地诊断产物，不入库）：

- `evidence/runtime/versions.txt`（node v24.22.3 / npm 11.19.1 / `dsh --version: 0.3.0-rc.3` /
  TUI package 0.7.0 / dsh-base 0.3.0-rc.3 / nvim 0.12.5）
- `evidence/runtime/exit-code.txt`（`0`）、`boot-stdout.log` / `boot-stderr.log`（均空）、
  `dump-tui.txt`（banner `dsh-nvim-tui 0.7.0` + 会话 + statusline + 首次启动引导）
- `home/nvim-tui-errors.log`：`boot-complete active=…` → `quit code=0` → `nvim-exit code=0`
- `evidence/api-diff.txt`：rc.1 vs rc.3 逐包 `lib/` 差异清单（344 个包逐字节一致、45 个包有
  改动、1 个包退役）
- `tsconfig.rc3.json`（rc.3 类型路径映射）

## rc.1 → rc.3 API diff（TUI 消费面）

对照口径：`node_modules/.probe-030rc1`（rc.1）vs `node_modules/.probe-030rc3`（rc.3），
逐包 `diff -rq lib/`。完整清单见 `node_modules/.probe-030rc3/evidence/api-diff.txt`。

### 1. TUI 的 14 个 `@deepseek-ai/dsh-*` devDependency 包（+ `cordis`）

| 包 | `lib/`（含 `lib/types/`）rc.1 → rc.3 | 结论 |
|---|---|---|
| `dsh-agent` / `dsh-llm` / `dsh-ptc-runtime` / `dsh-sandbox` / `dsh-sandbox-policy` / `dsh-scope` / `dsh-session` / `dsh-system-prompt` / `dsh-typert-protocol` / `dsh-user-approval` / `dsh-util-values` / `dsh-workspace` | **逐字节一致** | 无变化 |
| `dsh-tools` | 1 文件：`lib/types/contracts.d.ts` 注释里的文档链接 `implemented/` → `archived/` | 仅注释，**无 API 变化** |
| `dsh-session-projection` | 3 文件：`lib/index.js`、`lib/types/index.d.ts`、`lib/types/index.js`，都是文件头注释里的 RFC 链接改成 decision 链接 | 仅注释，**无 API 变化** |
| `@deepseek-ai/cordis` | `lib/` **逐字节一致**；`package.json` 版本 4.2.0 → 4.2.1，peer/dep pin 跟着调（`cordis-plugin-include` / `cordis-plugin-loader` → `~1.2.1`、`cosmokit` → `~1.10.1`） | 仅版本号，**无 API 变化** |

同类「仅注释」改动还有：`dsh-session-projection-cache`（2 文件，同一份 RFC 链接）、
`dsh-working-directory`（`index.d.ts` 注释：notice 失败改为 "logs a warning"）、
`dsh-shell`（`types.d.ts` 注释里的 timeout 文档链接）。TUI 用到的服务面都没变。

### 2. `dsh-user-questions`：新增阻塞超时（**增量**）

rc.3 的 `@deepseek-ai/dsh-user-questions` 新增了「Host 侧阻塞提问超时」这一整条链路
（`lib/types/question-deadline.js` 新模块；15 个文件差异见 `api-diff.txt`）：

- 客户端事件 `user-questions/request` 的请求类型 `AskUserQuestionRequestEvent` 变成联合：
  - 旧分支：`{ questions, agent?, signal?, wait?: { callId, timed? } }`（`timeout?: never`）
    —— **形状与语义完全不变**，通道本身也不改名；其中 `wait: { callId, timed: true }` 是
    `ask_user_question` 带 `timeoutMs` 的**前台等待（timed wait）**，配套服务方法
    `attachWait(agent, callId, signal): AsyncIterable<{ remainingMs: number }>`（rc.1 就有，
    rc.3 未变）：**流打开即 claim**（`TimedQuestionWait.claims` 非空 → 宿主清除自己的 deadline
    timer、暂停计时），**首帧**是 Host 计算的 `remainingMs`，之后不再推帧；**流关闭 / abort
    即释放 claim**（宿主 `schedule()` 按 `deadline - Date.now()` 恢复 timer；若已过 deadline
    则立即 `close(ASK_TIMED_OUT)` → `wait.signal` abort → 请求 `signal` abort，`askTimed()`
    把 `ASK_TIMED_OUT` 映射为 `{ pending: true, callId }`）；没有任何 claim（含最后一个 Client
    断开）时宿主在原 deadline 放行模型。
  - 新分支：`{ questions, agent?, signal?, timeout: { id: QuestionTimeoutId } }`
    （`wait?: never`）—— 只有当宿主侧 `ask()` 收到正的 `timeoutMs` 时才会带这个分支。
- 新类型：`QuestionTimeoutId`（`Branded<'QuestionTimeoutId'>`）、
  `QuestionTimeoutEvent = { remainingMs: number } | { held: true }`。
- 新服务方法（都在 `UserQuestionService` 上，`Remote` 装饰器暴露给客户端）：
  - `watchTimeout(agent: Agent, id: QuestionTimeoutId, signal: AbortSignal): AsyncIterable<QuestionTimeoutEvent>`
    —— **只观察、不暂停计时**。首帧给剩余毫秒；之后在 hold 时给 `{ held: true }`；
    请求结算（回答 / 取消 / 超时）或观察方 abort 时流结束；请求已不在时**不发任何帧**；
    重连时若已 hold 则只给 `{ held: true }`。要求 `agent` 是活着的 root agent
    （否则 `assertLiveRoot` 抛错）。
  - `holdTimeout(agent: Agent, id: QuestionTimeoutId): boolean` —— 永久取消该请求的超时
    （问题仍可回答）；返回 `false` 表示这个 deadline 不属于该 agent 或问题已经结束。
- `ask()` 请求类型 `AskUserQuestionRequest` 增加 `timeoutMs?: number`（旧形状等价于省略
  = 无限等待）；新错误码 `ASK_TIMED_OUT`（未被 hold 的 deadline 到期）与 `BAD_TIMEOUT`
  （非整数 / 非正 / 超上限的计时器时长）。`askTimed()` 的入参收紧为
  `Omit<AskUserQuestionRequest, 'wait' | 'timeoutMs'>`（前台倒计时是另一条既有路径）。
- 超时由 `QuestionDeadline` 持有：到期 `close(ASK_TIMED_OUT)` 会让 `signal` abort，
  `ask()` 抛 `ASK_TIMED_OUT`；`hold()` 清掉 timer 并让所有观察者收到 `{ held: true }`；
  请求结束时 `deadlines.delete(id)`，观察者随之收流。

**对 TUI 的含义**：rc.3 带 `timeout.id` 的请求对 TUI 而言仍是同一个
`user-questions/request` 形状（多一个 `timeout` 字段）；带 `wait: { callId, timed: true }`
的 timed 请求不是 `timeout.id` 分支，宿主不会发 `watchTimeout` 帧，客户端要自己通过
`attachWait` claim 并倒计时。TUI 两条路径都已接入（见下「已实现」）；在宿主不提供
`watchTimeout` / `holdTimeout`（rc.1 / rc.2 或裁剪组合）时降级回旧界面：请求仍可
回答 / 取消，宿主在超时后自行以 `ASK_TIMED_OUT` 结束（`attachWait` 缺失时同样降级，只是没有
倒计时 / `[h]`）。
`dsh-user-questions` **不是**本仓库的 devDependency（TUI 通过 host 事件 + 本地结构类型消费它），
所以类型探针额外映射了它的类型入口，但 `npm run check` 不依赖它。

### 3. TUI 相关的其它包（不属于那 15 个 `@deepseek-ai/*` devDependency）

- `dsh-app-boot`：新增 `migrate-cua.js`（`migrateCuaBundle()`，见下「CUA」）。
- `dsh-official-bundles`：`dsh-cua-bundle` 从 `OPTIONAL_BUNDLES` / `EXTENSION_BUNDLES` /
  `EXPERIMENTAL_BUNDLES` 里移除；`PROFILE_TEMPLATES` 新增 `cua-mcp`（`@deepseek-ai/dsh-cua-mcp`）；
  `dsh-experimental-auto-review` 从 `MORE_BUNDLES` 挪到 `EXTENSION_BUNDLES`。
- `dsh-tool-registry-native`：`apply(ctx, config?)` 新增可选 `Config { allow?: string[] }`
  （按名字限定该 root 能声明 / 执行的工具）；TUI 不直接调用它。
- `dsh-agent-loop`：`agents` 配置从「`never`（配置即校验失败）」改成「启动时忽略 + 每个
  load 打一次 warning」；TUI 不写这段配置。
- `dsh-cua` / `dsh-cua-animations` / `dsh-cua-macos` / `dsh-frame-forwarding` /
  `dsh-app-cast`：CUA 相关（见下节）。

### 4. 包清单变化（rc.1 → rc.3）

- **退役**：`@deepseek-ai/dsh-cua-bundle`（rc.1 的「Optional Computer Use for macOS and
  Windows」实验 bundle）在 rc.3 不再发布。
- 新增（rc.3 包集里有、rc.1 没有的）：无。
- 包集口径（`@deepseek-ai/*` 全量）：rc.1 probe **390** 个 —— 379 个 `dsh-*`（含
  `dsh-cua-bundle`）全 `0.3.0-rc.1`、cordis 4.2.0、`cordis-plugin-*`（1.2.0 ×3 + timer 1.3.0）、
  `cosmokit` 1.10.0、`schemastery` 3.20.0、`node-addon-system*` 0.1.2 ×2、`libreoffice-kit*`
  （0.2.5 + 0.2.4）；rc.3 probe **389** 个 —— 378 个 `dsh-*` 全 `0.3.0-rc.3`、cordis 4.2.1、
  `cordis-plugin-*`（1.2.1 ×3 + timer 1.3.1）、`cosmokit` 1.10.1、`schemastery` 3.20.1、
  `node-addon-system*` 0.1.2 ×2、`libreoffice-kit*`（0.2.5 + 0.2.4）。

## CUA（Computer Use）在 rc.3 的变化

rc.1 → rc.3 的功能面变化几乎都在 CUA 上，且都在 Web / Desktop / 宿主组合层——**TUI 不跟进
这部分 UI，也不把它算进 TUI 支持范围**：

1. **从可选实验 bundle 变成内置默认**：rc.1 的 CUA 是独立 bundle
   `@deepseek-ai/dsh-cua-bundle`（`platforms: [darwin, win32]`，`OPTIONAL_BUNDLES` +
   `EXPERIMENTAL_BUNDLES`，插件管理器里默认关闭、带 Experimental 标记）。rc.3 退役该 bundle，
   把 CUA 折进 `@deepseek-ai/dsh-web-app` 的 `dsh.bundle.patch`：
   `./cua.patch.yml` 插入 `ui-cua` 行（`@deepseek-ai/dsh-cua`，非 darwin/win32 自动 disabled）
   与 `cua-runtime` 组（`cua-provider-registry` / `cua-macos` / `cua-windows` /
   `frame-forwarding` / `app-cast` / `cua-animations`，统一 `inject: [cuaEnabled]`）。
2. **`ui-cua` 有配置表单，`enabled` 默认 `true`**：rc.3 的 `dsh-cua` 定义
   `Config = { enabled: true, blockSystemInput: true, blockPreview: false, blockAnimations: false }`
   （都 `volatile`），并 `provide("cuaEnabled", …)`；rc.1 没有这份配置。`dsh-cua` 的
   `CuaConfigFields` 还新增 `approvalTimeoutMs`（默认 30000，可设 `false`），
   `offerSkill` 默认从 `false` 改成 `true`。
3. **旧 profile 迁移**：`dsh-app-boot` 的 `migrateCuaBundle()` —— 仍列着 `dsh-cua-bundle`
   的 profile 会被换掉 bundle 引用，并在 profile 的 `cordis.patch.yml` 里补 `ui-cua` 行
   （`config: { enabled: true }`）；已有 `ui-cua` 覆盖行则补写 `enabled: true`。
4. **客户端面（Web / Desktop）**：`dsh-cua/client.js` 新增设置页（Plugins → Computer use）、
   应用权限面板、首次使用引导（`Got it` 倒计时）、应用授权卡的倒计时拒答按钮
   （`rejectCountdown`）、Session panel 的 Computer use 活动行；`dsh-cua-animations` 新增
   自己的 Web 偏好与原生 overlay。**这些全是 Web/Desktop 客户端，TUI 不提供**。
5. **TUI 组合里 CUA 不存在**：最小 TUI profile 只挂 `@deepseek-ai/dsh-base` + `dsh-nvim-tui`，
   不挂 `ui-cua` / `cua.patch.yml`，所以没有 provider、没有 CUA 工具、没有 CUA 授权提示。
   如果用户自己把 `dsh-web-app` 之类的组合与 TUI 混在同一个 profile，CUA 工具调用会作为普通
   工具调用出现在 TUI 工具卡里（通用渲染，无特判），但 CUA 的预览 / 动画 / 设置页仍然只在
   Web/Desktop 生效——**不要把「工具调用的通用显示」读成「TUI 支持 CUA 预览 / 指针 / 动画」**。

## 已完成的适配（代码位置）

| 改动 | 位置 | 说明 |
|---|---|---|
| devDependencies 锚点前移 | `package.json` | 14 个 `@deepseek-ai/dsh-*` → `0.3.0-rc.3`；`@deepseek-ai/cordis` → `~4.2.1`（共 15 个 `@deepseek-ai/*`）；peer / `engines.dsh` / `engines.node` 不变 |
| 锁文件同步 | `package-lock.json` | Node 24.22.3 下重生成；23 个 `dsh-*` 全 rc.3 + cordis 4.2.1；重跑幂等；`npm ci` 校验 exit 0 |
| rc.3 类型探针 | `node_modules/.probe-030rc3/tsconfig.rc3.json` | 与 rc.1 探针同一组 path 映射，外加 `@deepseek-ai/dsh-user-questions` |
| 隔离宿主 + headless 启动证据 | `node_modules/.probe-030rc3/evidence/runtime/` | `build-profile.sh` / `run-boot.sh`；`versions.txt`、`exit-code.txt`、`dump-tui.txt` |
| 逐包 API diff 证据 | `node_modules/.probe-030rc3/evidence/api-diff.txt` | rc.1 vs rc.3 的 `lib/` 差异清单 |
| user-questions 超时 UI（新功能） | `src/kernel/question-timeout.ts` / `src/commands/questions-timeout.ts` / `src/commands/index.ts` / `src/commands/core.ts` / `nvim/lua/dsh_tui/popup_core.lua` | blocking `timeout.id` 倒计时 + `h` hold（`watchTimeout` / `holdTimeout`）；timed `wait: { callId, timed: true }` 的 `attachWait` claim 倒计时 / `h` 保持 claim / 到期释放 claim（`dsh-questions-timeout-expired`）；两者共用 `questions_close_silent`（超时 / abort 静默关浮窗）；队列 ops 在 `questions-timeout.ts`（`installQuestionsQueue`）；见下「已实现」 |
| 文档 | `README.md` / `CHANGELOG.md` / `UPGRADE.md` / 本文件 | 支持版本、支持矩阵、未覆盖项 |

**rc.1 → rc.3 的 API 适配零代码改动**：对 TUI 消费面没有 breaking（见上「API diff」）；本版
新增的代码改动只有 rc.3 的 user-questions 超时 UI（增量新功能，不是适配性修改）。

### 已实现：user-questions 超时 UI（rc.3）

实现位置：`src/kernel/question-timeout.ts`（共享类型 + `watchTimeout` / `attachWait` 帧折叠 +
Lua payload，`mode: 'blocking' | 'timed'`）、`src/commands/questions-timeout.ts`
（`user-questions/request` 宿主 handler、`dsh-questions-hold` /
`dsh-questions-timeout-expired` 通知体，以及问题队列 ops `installQuestionsQueue` —— 队首 entry
记录 + `show_questions` 初始 timeout 参数 + abort 时静默关浮窗）、`src/commands/index.ts`
（`installQuestionsQueue(app)` 接线）、`src/commands/core.ts`（`dsh-questions-timeout-expired`
通知注册）、`nvim/lua/dsh_tui/popup_core.lua`（倒计时行 / 页脚提示 / `h` 键 / 定时器 /
timed 到期通知 / `questions_close_silent`）。行为（**blocking `timeout.id` 路径**）：

- **带 `timeout.id` 且带 `agent` 的请求**：启动 `userQuestions.watchTimeout(agent, id, signal)`
  （`signal` 是本地 `AbortController`；收到的每一帧折进 entry 的 timeout 状态）。首帧
  `{ remainingMs }` → 浮窗第一行显示 `超时倒计时: m:ss`（`ceil` 到秒，Lua 侧本地每 250ms
  递减，不需要宿主再推帧），页脚追加 `[h] 保持`；`watchTimeout` 的 `{ held: true }` →
  该行换成 `已保持（不会超时）`，页脚去掉 `[h]`。
- **`h` 键**：浮窗里按 `h` 发 `dsh-questions-hold` 通知 → 对当前展示的 entry 调
  `userQuestions.holdTimeout(agent, id)`；**只有返回 `true`** 才把该行切成
  `已保持（不会超时）` 并推给浮窗——返回 `false`（deadline 不属于该 agent / 问题已结束）
  或 `holdTimeout` 抛错时不显示已保持。`holdTimeout` 缺失或 watch 没起来时既没有 `[h]` 提示
  也没有 `h` 键（Lua 侧按 `canHold` 挂键 / 渲染）。
- **结束时 abort watcher**：回答（`settleQuestions`）、取消（`dsh-questions-cancelled`）、
  请求 `signal` abort、队列丢弃/teardown 都经 entry 的 resolve/reject 包装 abort watcher
  并解绑 listen；之后不再有帧推给浮窗。
- **超时到期 / 请求 abort 静默关闭浮窗（`questions_close_silent`）**：`abortQuestions` 取消的是
  队首时，runner 先调 Lua `questions_close_silent()`（仅当浮窗 kind 是 `questions` 时
  `close_float(false)`，不发 `dsh-questions-answered` / `dsh-questions-cancelled`）再推进队列
  ——此前浮窗会停在 `0:00` 直到用户按 Esc，而且 `advanceQuestions` 打开下一个队首时
  `open_float` 的 replace 通知会误发 `dsh-questions-cancelled` 去结算那个新队首。正常回答 /
  取消由浮窗自己关闭（`questions_confirm` / `questions_cancel`），不额外静默关闭。
- **降级（不崩）**：宿主没有 `userQuestions` 服务、服务上没有 `watchTimeout`、`watchTimeout`
  抛错/不返回流、或请求不带 `agent`（无法 watch）时**不设置 timeout 状态**：handler 照常入队
  并返回 Promise，`show_questions` 单参数调用——不显示倒计时行、没有 `[h]` 提示与 `h` 键，
  浮窗仍是旧界面，回答 / 取消照常可用。
- **旧请求不变**：不带 `timeout` / `wait` 的 `user-questions/request` 不启动 watcher，
  `show_questions` 只传一个参数（与 pre-rc.3 逐字节相同），不显示倒计时行、页脚没有
  `[h]`、也不挂 `h` 键。

**timed `ask_user_question`（`wait: { callId, timed: true }` + `attachWait`）**：

- **触发与 claim**：请求带有效 `wait.callId` + `wait.timed === true` **且带 `agent`** 时，
  handler 调 `userQuestions.attachWait(agent, callId, signal)` 并**保持流打开**（打开即
  claim，宿主 `TimedQuestionWait` 清除自己的 deadline timer、暂停计时）。`show_questions`
  先以旧界面打开浮窗，**首帧** `{ remainingMs }` 到达后设置 `entry.timeout`
  （`mode: 'timed'`、`canHold: true`）并推给浮窗 → 第一行 `超时倒计时: m:ss`、页脚 `[h] 保持`，
  Lua 侧本地每 250ms 递减。后续帧更新剩余时间（已保持时忽略，倒计时不会重启）。
- **`h` 保持**：不调 `holdTimeout`（它不拥有前台等待），而是**保持 attach 流打开**（claim 不
  释放 → 宿主 deadline 继续暂停）、本地标记 `held` 并停止倒计时 → 浮窗显示「已保持（不会
  超时）」；回答仍正常 resolve 返回 answers（`askTimed` 返回答案）。
- **到期释放 claim**：倒计时到 0 且未保持时，Lua 发一次
  `dsh-questions-timeout-expired`（定时器停止，行显示 `等待超时…`，**不渲染 `0:00`**）；
  runner 若队首 entry 是未保持的 timed wait 则 abort attach 流（**释放 claim**、清 `watchAbort`），
  宿主 deadline 恢复并按 `deadline - Date.now()` 到期 → `wait.signal` abort → 请求 `signal`
  abort → 复用 `abortQuestions` / `questions_close_silent()` 静默关闭浮窗（不误发 answered /
  cancelled）；`askTimed()` 把这次到期映射为 `{ pending: true, callId }`。已保持的 timed wait、
  blocking `timeout.id` 请求（倒计时到 0 **不**发该通知）与无队首时该通知是 no-op。
- **清理**：回答（`settleQuestions`）、取消（`dsh-questions-cancelled`）、请求 `signal` abort、
  队列丢弃/teardown 都经 entry 的 resolve/reject 包装 abort attach 流（释放 claim）并解绑。
- **降级（不崩）**：`attachWait` 缺失（服务没有该方法 / `userQuestions` 缺失 / 空对象）、
  抛错、返回非流、**无首帧**、或请求不带 `agent` 时**不设置 timeout 状态** → 旧界面（无倒计时
  行 / 无 `[h]` / 无 `h` 键），回答 / 取消仍照常；一旦有首帧则倒计时 / hold / 到期释放照常。
- **blocking 回归不变**：`timeout.id` 路径照旧（`watchTimeout` / `holdTimeout`、`h` 调
  `holdTimeout`、blocking 到 0 不通知、`{ held: true }` 帧折叠）；无 `wait` 的旧请求不碰
  `attachWait`。

验证边界（AC-006）：`npm run smoke` 覆盖 runner 侧（fake `userQuestions` 服务 + 真实队列 ops：
watchTimeout 收到的 `(agent, id, signal)`、帧 → `questions_set_timeout`、hold 返回 true / false、
回答 / 取消 / 请求 signal abort 时 watcher 被 abort、**队首 abort → `questions_close_silent`
且推进下一个队首、队首正常回答 / 取消不额外静默关闭、排队（非队首）entry 的 abort 不关队首
浮窗**、无 `agent` 时不启动 watcher / 无 timeout 状态 / 无 hold 回调、服务缺失 / 空对象 / 抛错
时不崩、无 timeout 不启动 watcher；**timed wait**：`attachWait(agent, callId, signal)` 参数与
唯一流、首帧前无 timeout 状态、首帧 `{remainingMs: 20000}` → `mode: 'timed'` / `canHold` /
payload 0:20、`h` 不调 `holdTimeout` 且不 abort 流并推 `held:true`、保持后迟到帧不重启倒计时、
回答返回 answers 且 abort 流、`dsh-questions-timeout-expired` → abort 流释放 claim 且宿主
signal abort 后静默关浮窗（`questions_close_silent` 是最后一个 luaCall）、保持后到期通知
不释放 claim、blocking `timeout.id` 的 `mode:'blocking'` 与到期通知不 abort watcher、
取消 / 请求 signal abort abort 流、`attachWait` 缺失 / 抛错 / 无首帧 / 无 agent 降级、
无 `wait` 旧请求不碰 `attachWait`）与 nvim 侧（倒计时行与本地递减、`h` → `dsh-questions-hold`、
`{held:true}` → `已保持（不会超时）` 且页脚去 `[h]`、`canHold=false` 与无 timeout 时的行 /
页脚 / keymap 不变、`questions_close_silent()` 只关 questions 浮窗且不发通知；**timed**：
`mode="timed"` 的 `{remainingMs: 20000}` → `超时倒计时: 0:20` 并本地递减到 0:19、到期发一次
`dsh-questions-timeout-expired` 且行显示 `等待超时…`（无 `0:00` 残留）、保持后停表且不通知、
blocking（无 `mode`）到 0 不发通知且保留原 `0:00` 行）。
**没有**在真实 rc.3 宿主上驱动一次 `ask({ timeoutMs })` 的端到端真机超时（smoke 的宿主是
fake；headless rc.3 boot 只证明启动链路不受影响）——所以这里不声称「rc.3 真机超时已跑通」。
**同样没有**在真实 rc.3 宿主上驱动 timed `ask_user_question`（`wait` + `attachWait` claim）的
端到端倒计时 / 到期释放 / pending 结果——所以这里也不声称「rc.3 真机 timed wait 已跑通」；
`attachWait` 的 claim / release 语义是按 rc.3 `TimedQuestionWait` 源码用 fake 流模拟的。

## 未覆盖与风险（不要读成「rc.3 真机已全量支持」）

- **没有**在 rc.3 上做真机模型对话（隔离 `DSH_HOME` 无 API key）。
- **没有**在 rc.3 上逐项重跑子代理 / AgentTeam / worktree / MCP 的能力级真机 smoke；
  这些包 `lib/` 逐字节一致是「API 没变」的证据，不是「rc.3 上跑过」的证据。
- **没有**在 rc.3 上验证完整 profile（只验了最小 profile 的 peer 全绑定）。
- **没有**在 rc.3 上亲测 CUA：TUI 最小 profile 不挂 CUA，CUA 的 Windows provider 在 macOS
  安装闭包里也不存在（`optionalDependencies`）。
- **user-questions 超时 UI 只在 fake 宿主 + headless nvim 上验证过**（见上「已实现」）：
  **没有**在真实 rc.3 宿主上驱动一次 `ask({ timeoutMs })` 的端到端超时 / hold；倒计时由
  TUI 本地按首帧 `remainingMs` 递减（宿主不周期性重推剩余时间，队列中排队的 timed 请求在
  成为队首时按 `deadlineAt` 重算一次剩余）；`watchTimeout` 断流/重连后的 `{ held: true }`
  重放帧按同一逻辑折叠，但**没有**在真机上演练断线重连。
- **timed `ask_user_question`（`wait` + `attachWait` claim）也只在 fake 宿主 + headless nvim
  上验证过**：**没有**在真实 rc.3 宿主上驱动 timed 工具调用的端到端倒计时 / 到期释放 claim /
  `{ pending: true, callId }` 结果 / 静默关闭；`attachWait` 的「打开即 claim（暂停 deadline）、
  首帧 `remainingMs`、流关闭 / abort 释放 claim 并恢复宿主 deadline」语义是按 rc.3
  `TimedQuestionWait` 源码用 fake 流模拟的。倒计时到 0 后浮窗行显示 `等待超时…`（不发
  `0:00`），随后依赖宿主按自身 deadline 发回 `signal` abort 才会静默关闭——若宿主不响应
  claim 释放（异常宿主 / 断连），浮窗会停在 `等待超时…` 直到用户按 Esc（旧界面仍可回答 / 取消）。
  已保持的 timed wait 依靠 attach 流保持 claim 实现「不会超时」，若流因网络 / 宿主异常断开，
  claim 会被释放、宿主 deadline 恢复（届时按普通到期走）。
- 本机根 `node_modules` 仍是旧拷贝（本次只更新 lock，不跑 `npm ci`）；`npm run check` 用的
  是根 `node_modules` 里的旧 dsh 类型，rc.3 声明下的类型编译由
  `node_modules/.probe-030rc3/tsconfig.rc3.json` 单独覆盖。
- rc.3 的 Web / Desktop 变化（CUA 客户端面、插件管理器、轨迹页、审批卡、user-questions 卡
  等 `dsh-client-ui-*` 改动）不在 TUI 支持范围内，也不构成 TUI 的验证范围。
