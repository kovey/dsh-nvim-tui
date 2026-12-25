/** Helper actions for `/mcp`: rc.3 OAuth login/logout (`mcpManager`) and
 *  Codex / Claude Code import (`connectors`). Pure formatting helpers are
 *  exported so smoke can assert the exact projection without a host. */
import { t, tf } from '../../kernel/i18n.js'
import type { McpManagerService } from '../../kernel/agent-extra-types.js'
import type {
  ConnectorImportItem, ConnectorImportPick, ConnectorImportResult, ConnectorImportSource,
  ConnectorsService, McpOAuthAttemptViewLike,
} from '../../kernel/host-extra-types.js'
import type { App } from '../../kernel/app.js'

export interface McpCommandDeps {
  /** Wait for the authorization URL to appear (`startAuthorization` returns
   *  `starting` before discovery completes). 0 disables polling. */
  waitMs?: number
  pollMs?: number
  sleep?: (ms: number) => Promise<void>
}

export interface ConnectorChoice {
  label: string
  value: string
  sourceKind: string
  item: ConnectorImportItem
}

const managerMissing = t('MCP manager 未装配（需要 rc.2 dsh-mcp-manager）')
const ACTIVE_PHASES = new Set(['starting', 'waiting-browser', 'exchanging', 'committing'])

const sourceName = (kind: string): string => kind === 'codex' ? 'Codex' : kind === 'claude-code' ? 'Claude Code' : kind

const blockText = (block: NonNullable<ConnectorImportItem['blocked']>): string => {
  const detail = typeof block.detail === 'string' && block.detail !== ''
    ? ` (${block.detail})`
    : Array.isArray(block.problems) && block.problems.length > 0 ? ` (${block.problems.join(', ')})` : ''
  return `${String(block.kind ?? 'blocked')}${detail}`
}

/** Pure projection of `scanImports()` into float lines + importable choices. */
export const connectorImportPlan = (sources: readonly ConnectorImportSource[]): {
  lines: string[]
  choices: ConnectorChoice[]
} => {
  const lines: string[] = []
  const choices: ConnectorChoice[] = []
  for (const src of sources) {
    const name = sourceName(src.kind)
    if (src.state === 'missing') { lines.push(`${name}: ${t('未找到配置')} (${src.path})`); continue }
    if (src.state === 'unreadable') { lines.push(`${name}: ${t('无法读取配置')} (${src.path})${src.reason ? ` · ${src.reason}` : ''}`); continue }
    const servers = src.servers ?? []
    if (servers.length === 0) { lines.push(`${name}: ${t('没有 MCP server')} (${src.path})`); continue }
    lines.push(`${name}: ${servers.length} ${t('个候选')} (${src.path})`)
    for (const item of servers) {
      const where = typeof item.project === 'string' && item.project !== '' ? `${item.project} / ` : ''
      const label = `${name} · ${where}${item.name}`
      if (item.blocked !== undefined) { lines.push(`  ✗ ${label} · ${t('不可导入')}: ${blockText(item.blocked)}`); continue }
      const value = `pick:${choices.length}`
      const disabled = item.disabled === true
      lines.push(`  · ${label}${disabled ? t('（来源中已停用）') : ''}`)
      choices.push({ label: `${label}${disabled ? t('（已停用）') : ''}`, value, sourceKind: src.kind, item })
    }
  }
  return { lines, choices }
}

/** ` /mcp status` authorization suffix (phase + URL/error, never tokens). */
export const authorizationStatusText = (attempt: McpOAuthAttemptViewLike | undefined): string => {
  if (attempt === undefined) return ''
  const phase = String(attempt.phase ?? 'unknown')
  const url = typeof attempt.authorizationUrl === 'string' && attempt.authorizationUrl !== '' ? ` · ${attempt.authorizationUrl}` : ''
  const error = typeof attempt.lastError === 'string' && attempt.lastError !== '' ? ` · ${attempt.lastError}` : ''
  return ` · ${tf('授权 {0}', [phase])}${url}${error}`
}

const latestAttempt = (manager: McpManagerService, name: string): McpOAuthAttemptViewLike | undefined => {
  try { return manager.list().find((row) => row.name === name)?.authorization } catch { return undefined }
}

const waitAuthorizationUrl = async (
  manager: McpManagerService,
  name: string,
  first: McpOAuthAttemptViewLike,
  deps: McpCommandDeps,
): Promise<McpOAuthAttemptViewLike> => {
  const waitMs = deps.waitMs ?? 8000
  const pollMs = deps.pollMs ?? 500
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)))
  let current = first
  let waited = 0
  while (waited < waitMs && typeof current.authorizationUrl !== 'string' &&
    typeof current.lastError !== 'string' && ACTIVE_PHASES.has(String(current.phase ?? ''))) {
    await sleep(pollMs)
    waited += pollMs
    const next = latestAttempt(manager, name)
    if (next !== undefined) current = next
  }
  return current
}

const noticeAttempt = (app: App, name: string, attempt: McpOAuthAttemptViewLike): void => {
  const phase = String(attempt.phase ?? 'unknown')
  const url = typeof attempt.authorizationUrl === 'string' ? attempt.authorizationUrl : ''
  const error = typeof attempt.lastError === 'string' ? attempt.lastError : ''
  if (phase === 'authorized') { app.notice(tf('MCP 授权成功: {0}', [name])); return }
  if (phase === 'failed' || error !== '') {
    app.notice(tf('MCP 授权失败 {0}（{1}）: {2}', [name, phase, error === '' ? t('未知错误') : error]))
    return
  }
  if (phase === 'cancelled') { app.notice(tf('MCP 授权已取消: {0}', [name])); return }
  if (url !== '') { app.notice(tf('MCP 授权 {0}: 请在浏览器打开 {1}（阶段: {2}）', [name, url, phase])); return }
  app.notice(tf('MCP 授权 {0} 已启动（阶段: {1}；/mcp status 查看状态，重试 /mcp login {0} 获取授权 URL）', [name, phase]))
}

export const mcpLoginAction = async (
  app: App, manager: McpManagerService | undefined, name: string, deps: McpCommandDeps,
): Promise<void> => {
  if (manager === undefined) { app.notice(managerMissing); return }
  if (name === '') { app.notice(t('用法: /mcp login <server>')); return }
  if (typeof manager.startAuthorization !== 'function') {
    app.notice(t('当前宿主不支持 MCP 授权登录（需要 dsh-mcp-manager 的 startAuthorization）'))
    return
  }
  try {
    const first = await manager.startAuthorization(name)
    noticeAttempt(app, name, await waitAuthorizationUrl(manager, name, first, deps))
  } catch (err) {
    app.notice(tf('MCP 授权失败: {0}', [(err as Error).message]))
  }
}

export const mcpLogoutAction = async (
  app: App, manager: McpManagerService | undefined, name: string,
): Promise<void> => {
  if (manager === undefined) { app.notice(managerMissing); return }
  if (name === '') { app.notice(t('用法: /mcp logout <server>')); return }
  if (typeof manager.signOut !== 'function') {
    app.notice(t('当前宿主不支持 MCP 退出登录（需要 dsh-mcp-manager 的 signOut）'))
    return
  }
  try {
    await manager.signOut(name)
    app.notice(tf('MCP 已退出登录: {0}', [name]))
  } catch (err) {
    app.notice(tf('MCP 退出登录失败: {0}', [(err as Error).message]))
  }
}

const reportImportResults = (
  app: App, results: readonly ConnectorImportResult[], picked: readonly ConnectorChoice[],
): void => {
  const byId = new Map<string, ConnectorImportResult>()
  for (const r of results) if (typeof r?.id === 'string') byId.set(r.id, r)
  for (const choice of picked) {
    const r = byId.get(choice.item.id)
    if (r === undefined) { app.notice(tf('MCP 导入未返回结果: {0}', [choice.item.name])); continue }
    if (r.status === 'imported') app.notice(tf('MCP 已导入: {0}', [choice.label]))
    else if (r.status === 'skipped') app.notice(tf('MCP 已跳过: {0}（配置已变化或名称冲突）', [choice.label]))
    else app.notice(tf('MCP 导入失败: {0} · {1}', [choice.label, String(r.message ?? t('未知原因'))]))
  }
}

export const mcpImportAction = async (
  app: App, connectors: ConnectorsService | undefined,
): Promise<void> => {
  if (connectors === undefined || typeof connectors.scanImports !== 'function' || typeof connectors.importServers !== 'function') {
    app.notice(t('MCP 导入需要 connectors 服务（启用 @deepseek-ai/dsh-client-ui-connectors / Connectors bundle 后可用）'))
    return
  }
  let sources: readonly ConnectorImportSource[]
  try {
    sources = await connectors.scanImports()
  } catch (err) {
    app.notice(tf('扫描 MCP 导入配置失败: {0}', [(err as Error).message]))
    return
  }
  const plan = connectorImportPlan(Array.isArray(sources) ? sources : [])
  const lines = plan.lines.length > 0 ? ['', ...plan.lines] : [t('没有发现 Codex / Claude Code 的 MCP server 配置')]
  await app.luaCall('require("dsh_tui").show_lines_float(...)', [t('导入 MCP 服务器'), lines]).catch(() => {})
  if (plan.choices.length === 0) {
    app.notice(t('没有可导入的 MCP server（Codex / Claude Code 配置缺失、不可读或候选全部被阻止）'))
    return
  }
  const rows: Array<{ label: string; value: string }> = []
  if (plan.choices.length > 1) rows.push({ label: tf('导入全部可导入（{0} 个）', [plan.choices.length]), value: 'all' })
  for (const choice of plan.choices) rows.push({ label: choice.label, value: choice.value })
  const pickedValue = await app.openPicker(t('选择要导入的 MCP server'), rows)
  if (pickedValue === null) { app.notice(t('已取消导入 MCP server')); return }
  const picked = pickedValue === 'all' ? plan.choices : plan.choices.filter((c) => c.value === pickedValue)
  if (picked.length === 0) return
  const picks: ConnectorImportPick[] = picked.map((c) => ({ id: c.item.id, digest: c.item.digest }))
  try {
    const results = await connectors.importServers(picks)
    reportImportResults(app, Array.isArray(results) ? results : [], picked)
  } catch (err) {
    app.notice(tf('导入 MCP server 失败: {0}', [(err as Error).message]))
  }
}
