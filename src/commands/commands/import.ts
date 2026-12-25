/** dsh_tui command: /import — import external chat history.
 *
 *  `/import deepseek` uses the host's rc.3 `deepseekChatImport` service through
 *  the in-process Connection Fetch handler (`connection.createSharedFetchHandler
 *  ('/api')` + `browserPeer`): POST /api/deepseek-chat-import/account streams
 *  NDJSON export/download/progress/outcome lines. A host without either service
 *  gets an explicit notice; results are never faked.
 */
import { t, tf, locale } from '../../kernel/i18n.js'
import { BUILD_VERSION, activeSessionCwd, type App } from '../../kernel/app.js'
import type {
  DeepseekChatImportServiceLike, HostConnectionLike,
} from '../../kernel/host-extra-types.js'
import type { ConnectionFetchHandlerLike, DeepseekImportLine, DeepseekImportOutcome } from '../../kernel/host-extra-types.js'
import type { WorkspaceEntityLike, WorkspacesService } from '../../kernel/types.js'
import {
  createImportProgressState, formatDeepseekImportLine, readNdjsonStream, shouldReportImportLine,
} from './import-format.js'

export interface ImportCommandDeps {
  timeoutMs?: number
}

const DEFAULT_IMPORT_TIMEOUT_MS = 35 * 60_000

const svcOf = <T>(app: App, name: string): T | undefined =>
  (app.svc as unknown as (name: string) => T | undefined)(name)

const errorMessage = (err: unknown): string => (err instanceof Error ? err.message : String(err))

const clientMeta = () => ({
  version: BUILD_VERSION,
  locale: locale(),
  timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60,
})

const hostOrigin = (app: App): string => {
  try {
    const origin = svcOf<{ getOrigin?: () => unknown }>(app, 'webServer')?.getOrigin?.()
    if (typeof origin === 'string' && origin !== '') return origin
  } catch { /* fall back: the in-process handler routes by pathname */ }
  return 'http://127.0.0.1'
}

const awaitWithSignal = <T>(promise: Promise<T>, signal: AbortSignal): Promise<T> => new Promise<T>((resolve, reject) => {
  const abort = (): void => { reject(signal.reason ?? new DOMException('Aborted', 'AbortError')) }
  if (signal.aborted) { abort(); return }
  signal.addEventListener('abort', abort, { once: true })
  promise.then(
    (value) => { signal.removeEventListener('abort', abort); resolve(value) },
    (error: unknown) => { signal.removeEventListener('abort', abort); reject(error) },
  )
})

/** Pick the target workspace: current workspace (session membership or cwd)
 *  is marked and highlighted; the full registry list is always offered. */
export const pickImportWorkspace = async (
  app: App, workspaces: readonly WorkspaceEntityLike[],
): Promise<WorkspaceEntityLike | undefined> => {
  const activeId = app.slices.sessions.activeId
  const cwd = activeSessionCwd(app)
  const rows = workspaces.map((w) => {
    const current = (activeId !== null && w.sessionIds.includes(activeId)) || w.path === cwd
    return {
      label: `📁 ${w.title} · ${w.path}${current ? t('（当前）') : ''}`,
      value: w.id,
      ...(current ? { active: true } : {}),
    }
  })
  const picked = await app.openPicker(t('选择 DeepSeek 导入目标工作区'), rows)
  if (picked === null) return undefined
  return workspaces.find((w) => w.id === picked)
}

const validateServices = (
  app: App,
): { connection: HostConnectionLike; workspace: WorkspacesService } | undefined => {
  if (svcOf<DeepseekChatImportServiceLike>(app, 'deepseekChatImport') === undefined) {
    app.notice(t('DeepSeek 导入需要宿主装配 deepseekChatImport 服务（@deepseek-ai/dsh-deepseek-chat-import 行未挂载）'))
    return undefined
  }
  const connection = svcOf<HostConnectionLike>(app, 'connection')
  if (connection === undefined || typeof connection.createSharedFetchHandler !== 'function' ||
    connection.browserPeer === undefined) {
    app.notice(t('DeepSeek 导入需要宿主装配 connection 服务（@deepseek-ai/dsh-client-connection 行未挂载）'))
    return undefined
  }
  const workspace = svcOf<WorkspacesService>(app, 'workspaceRegistry')
  if (workspace === undefined || typeof workspace.list !== 'function') {
    app.notice(t('workspaceRegistry 服务未装配（profile 加入 dsh-workspace 后可用）'))
    return undefined
  }
  return { connection, workspace }
}

const refreshSessions = async (app: App): Promise<void> => {
  try {
    if (typeof app.slices.sessions.refreshHistory === 'function') await app.slices.sessions.refreshHistory()
  } catch (err) {
    app.notice(tf('刷新 /sessions 失败: {0}', [errorMessage(err)]))
  }
}

const consumeImportResponse = async (
  response: Response,
  signal: AbortSignal,
  onLine: (line: DeepseekImportLine) => void,
): Promise<void> => {
  if (!response.ok) {
    const detail = await awaitWithSignal(response.text().catch(() => ''), signal).catch(() => '')
    throw new Error(`HTTP ${String(response.status)}${detail === '' ? '' : ` · ${detail.slice(0, 200)}`}`)
  }
  if (response.body === null) throw new Error(t('导入响应没有内容'))
  const stream = response.body as unknown as ReadableStream<Uint8Array>
  await awaitWithSignal(readNdjsonStream(stream, onLine, signal), signal)
}

const performImport = async (
  app: App,
  connection: HostConnectionLike,
  workspace: WorkspaceEntityLike,
  deps: ImportCommandDeps,
): Promise<void> => {
  const timeoutMs = deps.timeoutMs ?? DEFAULT_IMPORT_TIMEOUT_MS
  const signal = AbortSignal.timeout(timeoutMs)
  const handler = connection.createSharedFetchHandler?.('/api') as ConnectionFetchHandlerLike | undefined
  if (handler === undefined || typeof handler.fetch !== 'function') {
    app.notice(t('connection 服务未提供 /api Fetch handler（宿主版本过旧）'))
    return
  }
  const request = new Request(new URL('/api/deepseek-chat-import/account', hostOrigin(app)), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ workspaceId: workspace.id, client: clientMeta() }),
    signal,
  })
  app.notice(tf('开始从 DeepSeek 账号导入会话到工作区「{0}」（{1}）…', [workspace.title, workspace.path]))
  const progress = createImportProgressState()
  let outcome: DeepseekImportOutcome | undefined
  try {
    const response = await awaitWithSignal(handler.fetch(request, connection.browserPeer), signal)
    await consumeImportResponse(response, signal, (line) => {
      if (line.type === 'outcome') outcome = line.outcome
      if (shouldReportImportLine(line, progress)) app.notice(formatDeepseekImportLine(line))
    })
    if (signal.aborted) throw signal.reason
    if (outcome === undefined) app.notice(t('DeepSeek 导入响应不完整（没有 outcome 结果行）'))
  } catch (err) {
    if (signal.aborted) app.notice(tf('DeepSeek 导入超时或已取消（{0} ms）', [timeoutMs]))
    else app.notice(tf('DeepSeek 导入失败: {0}', [errorMessage(err)]))
  } finally {
    await refreshSessions(app)
  }
}

export const importCommand = async (
  app: App, a: string | undefined, deps: ImportCommandDeps = {},
): Promise<void> => {
  const arg = (a ?? '').trim().toLowerCase()
  if (arg !== 'deepseek') {
    app.notice(t('用法: /import deepseek（从已登录的 DeepSeek 账号导出并导入会话）'))
    return
  }
  const services = validateServices(app)
  if (services === undefined) return
  let workspaces: readonly WorkspaceEntityLike[]
  try {
    workspaces = services.workspace.list()
  } catch (err) {
    app.notice(tf('读取工作区失败: {0}', [errorMessage(err)]))
    return
  }
  if (workspaces.length === 0) {
    app.notice(t('没有可用工作区（先 /workspace add <目录>）'))
    return
  }
  const target = await pickImportWorkspace(app, workspaces)
  if (target === undefined) {
    app.notice(t('已取消 DeepSeek 导入'))
    return
  }
  await performImport(app, services.connection, target, deps)
}

export function installImportCommand(app: App): void {
  app.registerCommands([{
    name: '/import',
    desc: t('导入外部会话（DeepSeek 账号导出导入）'),
    usage: t('deepseek'),
    group: t('会话'),
    args: [{ kind: 'oneof', values: ['deepseek'] }],
    fn: (a?: string) => importCommand(app, a),
  }])
}
