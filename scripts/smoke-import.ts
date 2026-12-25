/** Smoke coverage for `/import deepseek` (AC-002; TC-003 / TC-008 / TC-010):
 *  Connection shared Fetch handler + NDJSON account route, failure/timeout
 *  handling and missing-service degradation. No real DeepSeek export runs. */
import assert from 'node:assert/strict'
import { importCommand } from '../lib/commands/commands/import.js'
import {
  parseDeepseekImportLine, formatDeepseekImportLine, formatByteSize, shouldReportImportLine, createImportProgressState,
} from '../lib/commands/commands/import-format.js'

interface PickerRow { label: string; value: string; active?: boolean }
interface FetchCall {
  url: string
  method: string
  contentType: string | null
  body: Record<string, unknown>
  peer: unknown
}
interface AppOpts {
  notices: string[]
  picker?: (title: string, items: PickerRow[]) => Promise<string | null>
  refresh?: () => void
  activeId?: string | null
  live?: Map<string, unknown>
}

const WORKSPACES = [
  { id: 'ws-1', path: '/repo', title: 'Repo', sessionIds: ['active'] },
  { id: 'ws-2', path: '/other', title: 'Other', sessionIds: [] },
]
const IMPORT_OUTCOME = {
  ok: true,
  value: {
    workspaceId: 'ws-1', workspacePath: '/repo', sessionIds: ['s1', 's2'], conversationCount: 2,
    omittedByLimit: 1, skipped: [{ conversationId: 'c9', reason: 'empty' }],
  },
}
const IMPORT_LINES = [
  { type: 'export', state: 'requesting' },
  { type: 'download', received: 1024, total: 4096 },
  { type: 'download', received: 1024, total: 4096 },
  { type: 'progress', done: 1, total: 2 },
  { type: 'progress', done: 2, total: 2 },
  { type: 'outcome', outcome: IMPORT_OUTCOME },
]
const encoder = new TextEncoder()

const makeImportApp = (services: Record<string, unknown>, opts: AppOpts): Record<string, unknown> => {
  const sessions: Record<string, unknown> = {}
  sessions['activeId'] = opts.activeId ?? null
  sessions['live'] = opts.live ?? new Map()
  sessions['refreshHistory'] = async () => { opts.refresh?.() }
  const app: Record<string, unknown> = {}
  app['slices'] = { sessions }
  app['svc'] = (name: string) => services[name]
  app['notice'] = (x: unknown) => { opts.notices.push(String(x)) }
  app['openPicker'] = opts.picker ?? (async () => null)
  app['luaCall'] = async () => undefined
  return app
}

const chunkedStream = (payload: string): ReadableStream<Uint8Array> => {
  const mid = Math.floor(payload.length / 2)
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(payload.slice(0, mid)))
      controller.enqueue(encoder.encode(payload.slice(mid)))
      controller.close()
    },
  })
}

const linesStream = (lines: unknown[]): ReadableStream<Uint8Array> =>
  chunkedStream(lines.map((l) => JSON.stringify(l)).join('\n') + '\n')

const makeImportFetch = (calls: FetchCall[]) => async (request: Request, peer: unknown): Promise<Response> => {
  const body = JSON.parse(await request.text()) as Record<string, unknown>
  calls.push({ url: request.url, method: request.method, contentType: request.headers.get('content-type'), body, peer })
  return new Response(linesStream(IMPORT_LINES), { status: 200, headers: { 'content-type': 'application/x-ndjson' } })
}

const makeConnection = (fetchCalls: FetchCall[]): Record<string, unknown> => {
  const peer = { principal: { kind: 'owner' } }
  const connection: Record<string, unknown> = {}
  connection['browserPeer'] = peer
  connection['peer'] = peer
  const fetch = makeImportFetch(fetchCalls)
  connection['createSharedFetchHandler'] = (channel: string) => {
    assert.equal(channel, '/api', '/import deepseek asks Connection for the /api handler')
    return { fetch }
  }
  return connection
}

const makeSuccessContext = () => {
  const notices: string[] = []
  const fetchCalls: FetchCall[] = []
  const connection = makeConnection(fetchCalls)
  const services: Record<string, unknown> = {}
  services['deepseekChatImport'] = { limits: () => ({}) }
  services['connection'] = connection
  services['workspaceRegistry'] = { list: () => WORKSPACES }
  services['webServer'] = { getOrigin: () => 'http://127.0.0.1:41234' }
  const pickerState = { title: '', items: [] as PickerRow[] }
  const picker = async (title: string, items: PickerRow[]): Promise<string> => {
    pickerState.title = title
    pickerState.items = items
    return 'ws-1'
  }
  const session = { header: { cwd: '/repo' } }
  const handle = { agent: { session } }
  const live = new Map([['active', { handle }]])
  let refreshCount = 0
  const app = makeImportApp(services, {
    notices, picker, activeId: 'active', live, refresh: () => { refreshCount++ },
  })
  return { app, notices, fetchCalls, pickerState, connection, refreshCount: () => refreshCount }
}

const assertImportSuccess = (ctx: ReturnType<typeof makeSuccessContext>): void => {
  const call = ctx.fetchCalls[0]
  assert.equal(ctx.fetchCalls.length, 1, 'one account-route POST is issued')
  assert.equal(call?.method, 'POST')
  assert.equal(new URL(call?.url ?? '').pathname, '/api/deepseek-chat-import/account')
  assert.equal(call?.contentType, 'application/json')
  assert.equal(call?.peer, ctx.connection['peer'], 'the call runs as the owner browserPeer')
  assert.equal(call?.body['workspaceId'], 'ws-1')
  const client = call?.body['client'] as { version?: unknown; locale?: unknown; timezoneOffsetSeconds?: unknown }
  assert.equal(typeof client?.version, 'string')
  assert.equal(typeof client?.locale, 'string')
  assert.ok(Number.isInteger(client?.timezoneOffsetSeconds), 'client metadata carries timezoneOffsetSeconds')
  assert.ok(ctx.pickerState.title.includes('工作区'))
  assert.ok(ctx.pickerState.items.some((i) => i.value === 'ws-1' && i.label.includes('（当前）') && i.active === true),
    'current workspace is marked')
  assert.ok(ctx.pickerState.items.some((i) => i.value === 'ws-2' && !i.label.includes('（当前）')), 'all workspaces are listed')
  assert.ok(ctx.notices.some((n) => n.includes('正在请求 DeepSeek 导出账号会话')))
  assert.ok(ctx.notices.some((n) => n.includes('下载导出文件: 1.0 KB / 4.0 KB')))
  assert.ok(ctx.notices.some((n) => n.includes('正在导入会话: 1/2')))
  assert.ok(ctx.notices.some((n) => n.includes('DeepSeek 导入完成: 2 个会话') && n.includes('ws-1') &&
    n.includes('/repo') && n.includes('超出上限略过 1') && n.includes('跳过 1')), 'outcome reports counts/workspace/skips')
  assert.equal(ctx.notices.filter((n) => n.includes('下载导出文件')).length, 1, 'duplicate download lines are throttled')
  assert.equal(ctx.refreshCount(), 1, 'successful import refreshes /sessions')
}

const testImportSuccess = async (): Promise<void> => {
  const ctx = makeSuccessContext()
  await importCommand(ctx.app as never, 'deepseek', { timeoutMs: 5000 })
  assertImportSuccess(ctx)
}

const makeStatusApp = (lines: unknown[], notices: string[], refreshed: { count: number }): Record<string, unknown> => {
  const fetch = async (): Promise<Response> => new Response(linesStream(lines), { status: 200 })
  const connection: Record<string, unknown> = { browserPeer: {}, createSharedFetchHandler: () => ({ fetch }) }
  const services: Record<string, unknown> = {}
  services['deepseekChatImport'] = {}
  services['connection'] = connection
  services['workspaceRegistry'] = { list: () => [{ id: 'ws', path: '/w', title: 'W', sessionIds: [] }] }
  return makeImportApp(services, { notices, picker: async () => 'ws', refresh: () => { refreshed.count++ } })
}

const testImportFailures = async (): Promise<void> => {
  const notices: string[] = []
  const refreshed = { count: 0 }
  const failLines = [{ type: 'outcome', outcome: { ok: false, error: { reason: 'signed-out', message: 'not signed in' } } }]
  const failApp = makeStatusApp(failLines, notices, refreshed)
  await importCommand(failApp as never, 'deepseek', { timeoutMs: 1000 })
  assert.ok(notices.some((n) => n.includes('DeepSeek 导入失败（signed-out）: not signed in')),
    'failure outcome is shown with its reason')
  assert.ok(!notices.some((n) => n.includes('导入完成')), 'failure outcome never claims success')
  const httpError = async (): Promise<Response> => new Response('owner-only', { status: 403 })
  const errorConn: Record<string, unknown> = { browserPeer: {}, createSharedFetchHandler: () => ({ fetch: httpError }) }
  const services: Record<string, unknown> = { deepseekChatImport: {}, connection: errorConn }
  services['workspaceRegistry'] = { list: () => [{ id: 'ws', path: '/w', title: 'W', sessionIds: [] }] }
  const errorApp = makeImportApp(services, { notices, picker: async () => 'ws', refresh: () => { refreshed.count++ } })
  await importCommand(errorApp as never, 'deepseek', { timeoutMs: 1000 })
  assert.ok(notices.some((n) => n.includes('DeepSeek 导入失败: HTTP 403') && n.includes('owner-only')), 'HTTP error is surfaced')
  const partialApp = makeStatusApp([{ type: 'progress', done: 1, total: 2 }], notices, refreshed)
  await importCommand(partialApp as never, 'deepseek', { timeoutMs: 1000 })
  assert.ok(notices.some((n) => n.includes('响应不完整（没有 outcome 结果行）')),
    'stream ending without outcome is reported, not treated as success')
  assert.equal(refreshed.count, 3, 'every import attempt refreshes /sessions')
}

const testImportTimeout = async (): Promise<void> => {
  const notices: string[] = []
  const refreshed = { count: 0 }
  const stall = (): Promise<Response> => new Promise<Response>(() => {})
  const connection: Record<string, unknown> = { browserPeer: {}, createSharedFetchHandler: () => ({ fetch: stall }) }
  const services: Record<string, unknown> = { deepseekChatImport: {}, connection }
  services['workspaceRegistry'] = { list: () => [{ id: 'ws', path: '/w', title: 'W', sessionIds: [] }] }
  const app = makeImportApp(services, { notices, picker: async () => 'ws', refresh: () => { refreshed.count++ } })
  await importCommand(app as never, 'deepseek', { timeoutMs: 15 })
  assert.ok(notices.some((n) => n.includes('DeepSeek 导入超时或已取消（15 ms）')), 'timeout is reported explicitly')
  assert.ok(!notices.some((n) => n.includes('导入完成')), 'timeout never claims success')
  assert.equal(refreshed.count, 1)
}

const testImportDegrade = async (): Promise<void> => {
  const notices: string[] = []
  const connection: Record<string, unknown> = {
    browserPeer: {},
    createSharedFetchHandler: () => ({ fetch: async () => new Response('') }),
  }
  const run = async (services: Record<string, unknown>, arg: string) => {
    await importCommand(makeImportApp(services, { notices, picker: async () => null }) as never, arg)
  }
  await run({}, 'deepseek')
  assert.ok(notices.some((n) => n.includes('deepseekChatImport')))
  await run({ deepseekChatImport: {} }, 'deepseek')
  assert.ok(notices.some((n) => n.includes('connection')))
  await run({ deepseekChatImport: {}, connection }, 'deepseek')
  assert.ok(notices.some((n) => n.includes('workspaceRegistry')))
  await run({ deepseekChatImport: {}, connection, workspaceRegistry: { list: () => [] } }, 'deepseek')
  assert.ok(notices.some((n) => n.includes('没有可用工作区')))
  const oneWs = { list: () => [{ id: 'ws', path: '/w', title: 'W', sessionIds: [] }] }
  await run({ deepseekChatImport: {}, connection, workspaceRegistry: oneWs }, 'deepseek')
  assert.ok(notices.some((n) => n.includes('已取消 DeepSeek 导入')))
  await run({}, '')
  assert.ok(notices.some((n) => n.includes('用法: /import deepseek')))
}

const testImportFormatHelpers = (): void => {
  assert.equal(parseDeepseekImportLine('{"type":"progress","done":1,"total":2}').type, 'progress')
  assert.throws(() => parseDeepseekImportLine('not-json'), 'malformed NDJSON fails loudly')
  assert.throws(() => parseDeepseekImportLine('{"type":"unknown"}'), 'unknown line type is rejected')
  assert.equal(formatByteSize(512), '512 B')
  assert.equal(formatByteSize(1536), '1.5 KB')
  const st = createImportProgressState()
  assert.equal(shouldReportImportLine({ type: 'progress', done: 1, total: 20 }, st), true)
  assert.equal(shouldReportImportLine({ type: 'progress', done: 1, total: 20 }, st), false, 'duplicate progress throttled')
  assert.equal(shouldReportImportLine({ type: 'progress', done: 5, total: 20 }, st), false, 'mid progress throttled')
  assert.equal(shouldReportImportLine({ type: 'progress', done: 20, total: 20 }, st), true, 'final progress reported')
  const dl = createImportProgressState()
  assert.equal(shouldReportImportLine({ type: 'download', received: 100, total: 1000 }, dl), true)
  assert.equal(shouldReportImportLine({ type: 'download', received: 101, total: 1000 }, dl), false)
  assert.equal(shouldReportImportLine({ type: 'download', received: 200, total: 1000 }, dl), true)
  assert.equal(shouldReportImportLine({ type: 'outcome', outcome: { ok: false, error: { reason: 'busy', message: 'x' } } }, dl), true)
  const reused = { type: 'outcome', outcome: { ok: true, value: { workspaceId: 'w', sessionIds: ['a'] }, reusedExportAt: 0 } }
  assert.ok(formatDeepseekImportLine(reused as never).includes('复用既有导出'))
}

export async function runImportDeepseekSmoke(): Promise<void> {
  await testImportSuccess()
  await testImportFailures()
  await testImportTimeout()
  await testImportDegrade()
  testImportFormatHelpers()
  process.stdout.write('import deepseek smoke: ok\n')
}
