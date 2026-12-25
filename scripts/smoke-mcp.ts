/** Smoke coverage for rc.3 `/mcp login|logout|import` (AC-004; TC-005 /
 *  TC-006 / TC-008). Uses fake host services — no real authorization runs. */
import assert from 'node:assert/strict'
import { mcpCommand } from '../lib/commands/commands/mcp.js'
import { connectorImportPlan, authorizationStatusText } from '../lib/commands/commands/mcp-actions.js'

interface PickerRow { label: string; value: string }
type PickerFn = (title: string, items: PickerRow[]) => Promise<string | null>

const liveOf = (): Map<string, unknown> => new Map([['s', { handle: { agent: {} } }]])

const makeApp = (
  services: Record<string, unknown>, notices: string[], floats: unknown[][], picker?: PickerFn,
): Record<string, unknown> => {
  const app: Record<string, unknown> = {}
  app['slices'] = { sessions: { activeId: 's', live: liveOf() } }
  app['svc'] = (name: string) => services[name]
  app['notice'] = (x: unknown) => { notices.push(String(x)) }
  app['luaCall'] = async (_code: string, args?: unknown[]) => { floats.push(args ?? []) }
  app['openPicker'] = picker ?? (async () => null)
  return app
}

const makeAuthManager = (log: { started: string[]; signedOut: string[] }): Record<string, unknown> => {
  const auth = { phase: 'waiting-browser', authorizationUrl: 'https://auth.example/mcp?state=abc' }
  const row = { name: 'srv', configured: true, status: { state: 'waiting-authorization' }, authorization: auth }
  return {
    list: () => [row],
    restart: async () => {},
    startAuthorization: async (name: string) => { log.started.push(name); return auth },
    signOut: async (name: string) => { log.signedOut.push(name) },
  }
}

const testLoginLogout = async (): Promise<void> => {
  const notices: string[] = []
  const floats: unknown[][] = []
  const log = { started: [] as string[], signedOut: [] as string[] }
  const manager = makeAuthManager(log)
  const app = makeApp({ mcpManager: manager, tools: { schemas: () => [] } }, notices, floats)
  await mcpCommand(app as never, 'login srv', { waitMs: 0 })
  assert.deepEqual(log.started, ['srv'], '/mcp login calls mcpManager.startAuthorization(name)')
  assert.ok(notices.some((n) => n.includes('https://auth.example/mcp?state=abc') && n.includes('waiting-browser')),
    '/mcp login prints the authorization URL and phase')
  await mcpCommand(app as never, 'status')
  assert.ok(String(floats.at(-1)?.[1]).includes('https://auth.example/mcp?state=abc'),
    '/mcp status also shows the pending authorization URL')
  await mcpCommand(app as never, 'logout srv')
  assert.deepEqual(log.signedOut, ['srv'], '/mcp logout calls mcpManager.signOut(name)')
  assert.ok(notices.some((n) => n.includes('MCP 已退出登录: srv')))
}

const testAuthorizationPolling = async (): Promise<void> => {
  const notices: string[] = []
  let listedCount = 0
  let sleeps = 0
  const lateRow = { name: 'srv', configured: true, status: { state: 'waiting-authorization' } }
  const lateManager = {
    list: () => {
      listedCount++
      const authorization = listedCount >= 2
        ? { phase: 'waiting-browser', authorizationUrl: 'https://auth.example/late' }
        : { phase: 'starting' }
      return [Object.assign({}, lateRow, { authorization })]
    },
    restart: async () => {},
    startAuthorization: async () => ({ phase: 'starting' }),
  }
  const app = makeApp({ tools: { schemas: () => [] }, mcpManager: lateManager }, notices, [])
  await mcpCommand(app as never, 'login srv', { waitMs: 50, pollMs: 5, sleep: async () => { sleeps++ } })
  assert.ok(sleeps >= 1 && notices.some((n) => n.includes('https://auth.example/late')),
    'login polls list() until the authorization URL appears')
}

const makeConnectors = (): Record<string, unknown> => {
  const github = { id: 'codex:github', digest: 'dg-1', name: 'github', disabled: false }
  const broken = { id: 'codex:broken', digest: 'dg-2', name: 'broken', blocked: { kind: 'transport', detail: 'sse' } }
  const local = { id: 'codex:local', digest: 'dg-3', name: 'local-cmd', disabled: true }
  const codex = { kind: 'codex', path: '/home/u/.codex/config.toml', state: 'read', servers: [github, broken, local] }
  const claude = { kind: 'claude-code', path: '/home/u/.claude.json', state: 'missing' }
  const state = { scanCalls: 0, picks: [] as unknown[] }
  const connectors: Record<string, unknown> = {}
  connectors['scanImports'] = async () => {
    state.scanCalls++
    return [codex, claude]
  }
  connectors['importServers'] = async (picks: unknown[]) => {
    state.picks = picks
    return [
      { id: 'codex:github', status: 'imported' },
      { id: 'codex:local', status: 'failed', message: 'row write refused' },
    ]
  }
  connectors['state'] = state
  return connectors
}

const testImport = async (): Promise<void> => {
  const notices: string[] = []
  const floats: unknown[][] = []
  const pickerCalls: PickerRow[][] = []
  let answer: string | null = 'all'
  const picker: PickerFn = async (_title, items) => { pickerCalls.push(items); return answer }
  const connectors = makeConnectors()
  const state = connectors['state'] as { scanCalls: number; picks: unknown[] }
  const app = makeApp({ mcpManager: makeAuthManager({ started: [], signedOut: [] }), connectors, tools: { schemas: () => [] } }, notices, floats, picker)
  await mcpCommand(app as never, 'import')
  assert.equal(state.scanCalls, 1, '/mcp import calls connectors.scanImports()')
  const lastPicker = pickerCalls.at(-1) ?? []
  assert.ok(lastPicker.some((i) => i.label.includes('Codex') && i.label.includes('github')), 'picker lists the Codex candidate')
  assert.ok(lastPicker.some((i) => i.label.includes('local-cmd') && i.label.includes('已停用')),
    'disabled source rows stay importable and labeled')
  assert.ok(!lastPicker.some((i) => i.label.includes('broken')), 'blocked candidates are not selectable')
  assert.ok(lastPicker.some((i) => i.value === 'all'), 'multi-candidate scan offers import-all')
  const floatLines = (floats.at(-1)?.[1] ?? []) as string[]
  assert.ok(floatLines.some((l) => l.includes('Codex') && l.includes('github')))
  assert.ok(floatLines.some((l) => l.includes('broken') && l.includes('不可导入') && l.includes('transport')))
  assert.ok(floatLines.some((l) => l.includes('Claude Code') && l.includes('未找到配置')))
  assert.deepEqual(state.picks, [{ id: 'codex:github', digest: 'dg-1' }, { id: 'codex:local', digest: 'dg-3' }],
    'importServers receives id+digest picks for every importable candidate')
  assert.ok(notices.some((n) => n.includes('MCP 已导入: Codex · github')))
  assert.ok(notices.some((n) => n.includes('MCP 导入失败: Codex · local-cmd') && n.includes('row write refused')),
    'failed import result reports the refusal instead of claiming success')
  assert.ok(!notices.some((n) => n.includes('MCP 已导入: Codex · local-cmd')), 'failed import is never reported as imported')
  answer = 'pick:0'
  connectors['importServers'] = async (picks: unknown[]) => { state.picks = picks; return [{ id: 'codex:github', status: 'skipped' }] }
  await mcpCommand(app as never, 'import')
  assert.deepEqual(state.picks, [{ id: 'codex:github', digest: 'dg-1' }], 'selecting one candidate imports only that pick')
  assert.ok(notices.some((n) => n.includes('MCP 已跳过: Codex · github')))
  answer = null
  await mcpCommand(app as never, 'import')
  assert.deepEqual(state.picks, [{ id: 'codex:github', digest: 'dg-1' }], 'cancelled picker imports nothing')
  assert.ok(notices.some((n) => n.includes('已取消导入 MCP server')))
}

const testPlanHelper = (): void => {
  const item = { id: '1', digest: 'd', name: 'a', blocked: { kind: 'draft', problems: ['name-taken'] } }
  const plan = connectorImportPlan([{ kind: 'codex', path: '/c', state: 'read', servers: [item] }])
  assert.ok(plan.lines.some((l) => l.includes('draft') && l.includes('name-taken')))
  assert.equal(plan.choices.length, 0)
  assert.equal(authorizationStatusText(undefined), '')
  assert.ok(authorizationStatusText({ phase: 'waiting-browser', authorizationUrl: 'https://x' }).includes('授权 waiting-browser'))
}

const testDegrade = async (): Promise<void> => {
  const notices: string[] = []
  const toolsOnly = { tools: { schemas: () => [] } }
  const managerNoAuth = { list: () => [], restart: async () => {} }
  const importMissing = { scanImports: async () => [] }
  const importThrow = { scanImports: async () => { throw new Error('config editor missing') }, importServers: async () => [] }
  const importEmpty = { scanImports: async () => [{ kind: 'codex', path: '/c', state: 'missing' }], importServers: async () => [] }
  const run = (services: Record<string, unknown>, arg: string) =>
    mcpCommand(makeApp(services, notices, []) as never, arg)
  await run(toolsOnly, 'login srv')
  assert.ok(notices.some((n) => n.includes('MCP manager 未装配')))
  await run({ ...toolsOnly, mcpManager: managerNoAuth }, 'login srv')
  assert.ok(notices.some((n) => n.includes('不支持 MCP 授权登录')))
  await run({ ...toolsOnly, mcpManager: managerNoAuth }, 'logout srv')
  assert.ok(notices.some((n) => n.includes('不支持 MCP 退出登录')))
  await run({ ...toolsOnly, mcpManager: managerNoAuth }, 'login')
  assert.ok(notices.some((n) => n.includes('用法: /mcp login <server>')))
  await run({ ...toolsOnly, mcpManager: managerNoAuth }, 'logout')
  assert.ok(notices.some((n) => n.includes('用法: /mcp logout <server>')))
  await run(toolsOnly, 'import')
  assert.ok(notices.some((n) => n.includes('MCP 导入需要 connectors 服务')))
  await run({ ...toolsOnly, connectors: importMissing }, 'import')
  assert.ok(notices.some((n) => n.includes('MCP 导入需要 connectors 服务')), 'connectors without importServers is reported')
  await run({ ...toolsOnly, connectors: importThrow }, 'import')
  assert.ok(notices.some((n) => n.includes('扫描 MCP 导入配置失败') && n.includes('config editor missing')))
  await run({ ...toolsOnly, connectors: importEmpty }, 'import')
  assert.ok(notices.some((n) => n.includes('没有可导入的 MCP server')))
}

const testAuthOutcomes = async (): Promise<void> => {
  const notices: string[] = []
  const tools = { schemas: () => [] }
  const failing = { list: () => [], restart: async () => {}, startAuthorization: async () => { throw new Error('webServer missing') } }
  const authorized = { list: () => [], restart: async () => {}, startAuthorization: async () => ({ phase: 'authorized' }) }
  const failed = { list: () => [], restart: async () => {}, startAuthorization: async () => ({ phase: 'failed', lastError: 'denied' }) }
  const run = (mcpManager: unknown) =>
    mcpCommand(makeApp({ tools, mcpManager }, notices, []) as never, 'login srv', { waitMs: 0 })
  await run(failing)
  assert.ok(notices.some((n) => n.includes('MCP 授权失败: webServer missing')))
  await run(authorized)
  assert.ok(notices.some((n) => n.includes('MCP 授权成功: srv')))
  await run(failed)
  assert.ok(notices.some((n) => n.includes('MCP 授权失败 srv') && n.includes('denied')))
}

export async function runMcpExtrasSmoke(): Promise<void> {
  await testLoginLogout()
  await testAuthorizationPolling()
  await testImport()
  testPlanHelper()
  await testDegrade()
  await testAuthOutcomes()
  process.stdout.write('mcp login/logout/import smoke: ok\n')
}
