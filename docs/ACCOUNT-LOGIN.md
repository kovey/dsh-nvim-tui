# 官方账号浏览器登录与默认模型

本页说明 TUI 的 DeepSeek 账号登录（复用官方 dsh 账号插件）、登录后的默认模型
初始化规则，以及 `/models` / `/model` 对 `deepseek-account` 动态目录的支持。

## 组合：TUI 挂载 loopback host-webserver

官方 `dsh-deepseek-account` 的浏览器登录在宿主侧注册 `/oauth/callback` 路由，
并且要求 `ctx.get('webServer')` 存在（否则登录 attempt 以 `protocol` 失败）。
`dsh-base` 本身不挂 webserver；Web 组合由 `dsh-web-app` 挂载。

TUI 的 bundle patch（仓库根目录 `cordis.patch.yml`）因此显式插入一行：

```yaml
- insert:
    - id: nvim-tui-oauth-callback
      name: '@deepseek-ai/dsh-host-webserver'
      config:
        host: '127.0.0.1'
        port: 0
```

- 只绑定本机 loopback（`127.0.0.1`），`port: 0` 让操作系统分配空闲端口；
- 不提供静态文件、不暴露到网络；仅用于官方账号 OAuth 回调路由；
- `package.json` 声明 peer
  `@deepseek-ai/dsh-host-webserver >=0.3.0-rc.1 <0.4.0`，开发依赖钉
  `0.3.0-rc.3`（与其余 dsh devDependencies 一致）。

## `/account login` 流程

1. 取 `webServer = app.svc('webServer')`；若服务缺失或 `getOrigin()` 失败，
   给出明确 notice（点名 `@deepseek-ai/dsh-host-webserver` / 错误原因）并返回，
   **不崩溃**、不调用 `startSignIn`。
2. `callbackOrigin = webServer.getOrigin()`（形如 `http://127.0.0.1:<port>`，
   即宿主实际监听的 loopback origin；不再自行预留端口）。
3. 调 `startSignIn(client, callbackOrigin, 'web')`，展示并打开
   `attempt.authorizeUrl`（`openExternal` 可注入，供测试替换）。
4. 提示 SSH loopback：若在 SSH / 远程环境，需要先把本机端口转发到该
   loopback 回调端口（如 `ssh -L <本地端口>:127.0.0.1:<回调端口>`）再在浏览器
   完成授权。
5. 轮询 `getState().attempt.phase`，直到：
   - `succeeded`：提示登录成功，并执行默认模型初始化（见下）；
   - `failed` / `cancelled` / `expired`：给出明确 notice（含 phase 与
     errorCode），**不修改默认模型**；
   - 超时（默认 180 秒）：提示超时，**不修改默认模型**。

安全边界：TUI 只读账号安全视图（状态 / 资料 / 余额 / 登录 attempt）与
凭据的 `configured` 布尔值；**不读取、不输出、不记录账号 token，也不读写
`.credentials.yaml`**。

## 登录后的默认模型规则（官方 `initializeDefaultModel` 等价）

实现位于 `src/commands/commands/account-default-model.ts`
（`initializeAccountDefaultModel(app)`），从 `/account login` 成功路径调用，
与官方 `dsh-api-settings-controller` 的 `models.initializeDefaultModel()` 对齐：

1. **已配置第三方 API Key → 保留当前默认模型**：
   遍历 `llm.listConfigurableProviders()`，跳过 `deepseek-account`；对每个
   provider 用 `settings.describe({ redactSecrets: true })` 找到其
   `settingsNs` 命名空间，沿 `provider.settingsPath` 取出 profile 的
   `apiKeyEnv`，再以 `credentials.describe(ref).configured` 判断是否已配置。
   任一已配置即不覆盖当前默认模型。
   `settings` / `credentials` 服务缺失或读取失败时 fail closed：不覆盖。
2. **否则使用账号动态目录**：`llm.listModels('deepseek-account')` 取第一个
   模型并 `agentDefaultModel.saveSelection(...)`。
3. **保留已保存的 account 模型**：若当前默认模型已是
   `deepseek-account/<model>` 且该模型仍在动态列表中，则**不重写**，模型与
   `reasoningEffort` 原样保留；若已不在列表中，则切到第一个模型。
4. **失败不覆盖**：`listModels` 空、抛错或 `saveSelection` 失败都不覆盖默认
   模型、不崩溃（给出 notice）。

## `/models` 与 `/model` 的 `deepseek-account` 动态目录

- `deepseek-account` 的模型目录来自 `llm.listModels('deepseek-account')`
  （官方账号 `/models` 列表），不是静态 settings：
  - `/models` 目录展示这些动态模型（可 Enter 切换）；
  - `/model` 无参选择器同样列出动态模型；
  - `/model deepseek-account/<模型>` 用动态列表校验，不在列表中则提示未知模型。
- 其他静态 provider 的 `configuredModels`（settings 段解析）行为完全不变。
- 账号目录为空或 `listModels` 抛错时退化为不可枚举的 provider 行，不崩溃。

## 验证边界（如实说明）

- `npm test`（`scripts/smoke.ts`）使用 **fake** 的
  `webServer` / `deepseekAccount` / `settings` / `credentials` / `llm` /
  `agentDefaultModel` 覆盖：callbackOrigin 来自 `webServer.getOrigin()`、
  无 `webServer` 降级、登录成功触发默认模型切换、第三方 API Key 阻止切换、
  已保存 account 模型与 `reasoningEffort` 保留、账号目录显示与校验、失败 /
  取消 / 过期 / 超时 / 空目录 / 抛错不覆盖默认模型、静态 provider 行为不变。
- **没有**在自动化测试里运行真实浏览器的 OAuth 授权，也**没有**在真实宿主
  上跑端到端账号登录；真实登录需要在装配了本 bundle patch 的 profile 里手工
  执行 `/account login` 验证（包括 SSH 端口转发场景）。
