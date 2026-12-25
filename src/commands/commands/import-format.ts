/** Pure NDJSON/format helpers for `/import deepseek` (smoke-testable). */
import { t, tf } from '../../kernel/i18n.js'
import type { DeepseekImportLine, DeepseekImportOutcome } from '../../kernel/host-extra-types.js'

export interface ImportProgressState {
  downloadBucket: number
  lastProgress: number
}

export const createImportProgressState = (): ImportProgressState => ({ downloadBucket: -1, lastProgress: -1 })

export const formatByteSize = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes < 0) return String(bytes)
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[unit] ?? 'TB'}`
}

/** Parse one NDJSON line of `/api/deepseek-chat-import/account`. */
export const parseDeepseekImportLine = (raw: string): DeepseekImportLine => {
  const parsed: unknown = JSON.parse(raw)
  if (typeof parsed !== 'object' || parsed === null) throw new Error(t('导入响应行不是 JSON 对象'))
  const type = (parsed as { type?: unknown }).type
  if (type !== 'export' && type !== 'download' && type !== 'progress' && type !== 'outcome') {
    throw new Error(tf('未知的导入响应行类型: {0}', [String(type)]))
  }
  return parsed as DeepseekImportLine
}

/** Read a streaming NDJSON response, emitting one typed line per `\n`. */
export const readNdjsonStream = async (
  body: ReadableStream<Uint8Array>,
  onLine: (line: DeepseekImportLine) => void,
  signal?: AbortSignal,
): Promise<void> => {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  const onAbort = (): void => { void reader.cancel(signal?.reason).catch(() => {}) }
  signal?.addEventListener('abort', onAbort, { once: true })
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let idx = buffer.indexOf('\n')
      while (idx >= 0) {
        const raw = buffer.slice(0, idx).trim()
        buffer = buffer.slice(idx + 1)
        if (raw !== '') onLine(parseDeepseekImportLine(raw))
        idx = buffer.indexOf('\n')
      }
    }
    buffer += decoder.decode()
    const tail = buffer.trim()
    if (tail !== '') onLine(parseDeepseekImportLine(tail))
  } finally {
    signal?.removeEventListener('abort', onAbort)
    try { reader.releaseLock() } catch { /* already released */ }
  }
}

/** Throttle chat notices: export/outcome always; download every 10%; progress
 *  at the first 3, every 10th, and the final session. */
export const shouldReportImportLine = (line: DeepseekImportLine, state: ImportProgressState): boolean => {
  if (line.type === 'export' || line.type === 'outcome') return true
  if (line.type === 'progress') {
    const done = Number(line.done)
    if (done === state.lastProgress) return false
    if (done <= 3 || done === Number(line.total) || done % 10 === 0) {
      state.lastProgress = done
      return true
    }
    return false
  }
  const received = Number(line.received)
  const total = line.total === null ? null : Number(line.total)
  if (total === null || !Number.isFinite(total) || total <= 0) return true
  const bucket = Math.floor(received * 10 / total)
  if (received >= total || bucket > state.downloadBucket) {
    state.downloadBucket = bucket
    return true
  }
  return false
}

const outcomeText = (outcome: DeepseekImportOutcome): string => {
  if (!outcome.ok) {
    return tf('DeepSeek 导入失败（{0}）: {1}', [
      String(outcome.error?.reason ?? 'unknown'),
      String(outcome.error?.message ?? t('未知错误')),
    ])
  }
  const v = outcome.value
  const count = Array.isArray(v?.sessionIds) ? v.sessionIds.length : 0
  const path = typeof v?.workspacePath === 'string' && v.workspacePath !== '' ? ` (${v.workspacePath})` : ''
  const parts = [tf('DeepSeek 导入完成: {0} 个会话 → 工作区 {1}{2}', [count, String(v?.workspaceId ?? '?'), path])]
  const omitted = Number(v?.omittedByLimit ?? 0)
  if (Number.isFinite(omitted) && omitted > 0) parts.push(tf('超出上限略过 {0} 个', [omitted]))
  const skipped = Array.isArray(v?.skipped) ? v.skipped.length : 0
  if (skipped > 0) parts.push(tf('跳过 {0} 个', [skipped]))
  if (typeof outcome.reusedExportAt === 'number' && Number.isFinite(outcome.reusedExportAt)) {
    parts.push(tf('复用既有导出（{0}）', [new Date(outcome.reusedExportAt).toISOString()]))
  }
  return parts.join(' · ')
}

export const formatDeepseekImportLine = (line: DeepseekImportLine): string => {
  if (line.type === 'export') {
    return line.state === 'requesting' ? t('正在请求 DeepSeek 导出账号会话…') : t('等待 DeepSeek 生成导出文件…')
  }
  if (line.type === 'download') {
    const total = line.total === null ? '?' : formatByteSize(Number(line.total))
    return tf('下载导出文件: {0} / {1}', [formatByteSize(Number(line.received)), total])
  }
  if (line.type === 'progress') return tf('正在导入会话: {0}/{1}', [String(line.done), String(line.total)])
  return outcomeText(line.outcome)
}
