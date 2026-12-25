/** `/model <provider/model>` inside the subagent chat window.
 *
 *  A model switch is a CONTROL action, not a message to the child: the text
 *  never enters `subagents.prompt`/queuePrompt. rc.3 exposes
 *  `subagents.selectModelByUser({childSessionId, provider, model,
 *  reasoningEffort?}, signal)`; older hosts only have the host-side
 *  `selectModel(childId, selection, authority, signal)`, kept as a fallback
 *  behind the same user intent. Failures are shown in the chat feed and never
 *  touch the parent/child routing or the optimistic echo bookkeeping.
 */
import { t, tf } from '../kernel/i18n.js'
import type { App } from '../kernel/app.js'

export type SubagentModelCommand =
  | { kind: 'invalid'; message: string }
  | { kind: 'model'; provider: string; model: string; reasoningEffort?: string }

export interface SubagentModelSelectionLike {
  provider?: string
  model?: string
  reasoningEffort?: string
}

export interface SubagentModelServiceLike {
  selectModelByUser?: (
    request: { childSessionId: string; provider: string; model: string; reasoningEffort?: string },
    signal: AbortSignal,
  ) => Promise<{ selected?: SubagentModelSelectionLike } | void>
  selectModel?: (
    childId: string,
    selection: { provider: string; model: string; reasoningEffort?: string },
    authority: { kind: 'user' },
    signal: AbortSignal,
  ) => Promise<SubagentModelSelectionLike | void>
}

export interface SubagentChatTarget {
  childId: string
  parentId: string
  label: string
  feed: { appendNotice(text: unknown): void; pushError(text: unknown): void }
}

const USAGE = '/model <provider/model> [reasoningEffort]'

/** Parse one chat input. `undefined` = not a /model line (normal message). */
export const parseSubagentModelCommand = (text: string): SubagentModelCommand | undefined => {
  const trimmed = text.trim()
  if (trimmed !== '/model' && !/^\/model\s/u.test(trimmed)) return undefined
  const rest = trimmed.slice('/model'.length).trim()
  if (rest === '') return { kind: 'invalid', message: tf('用法: {0}', [USAGE]) }
  const tokens = rest.split(/\s+/u)
  if (tokens.length > 2) return { kind: 'invalid', message: tf('用法: {0}', [USAGE]) }
  const spec = tokens[0] ?? ''
  const parts = spec.split('/')
  if (parts.length !== 2 || parts.some((p) => p.trim() === '')) {
    return { kind: 'invalid', message: tf('用法: {0}', [USAGE]) }
  }
  const provider = (parts[0] ?? '').trim()
  const model = (parts[1] ?? '').trim()
  const effort = tokens[1]?.trim()
  return {
    kind: 'model',
    provider,
    model,
    ...(effort === undefined || effort === '' ? {} : { reasoningEffort: effort }),
  }
}

const modelLabel = (sel: SubagentModelSelectionLike): string =>
  `${sel.provider ?? '?'}/${sel.model ?? '?'}${sel.reasoningEffort !== undefined && sel.reasoningEffort !== '' ? ` ◎${sel.reasoningEffort}` : ''}`

const selectSubagentModel = async (
  svc: SubagentModelServiceLike,
  childId: string,
  cmd: Extract<SubagentModelCommand, { kind: 'model' }>,
  signal: AbortSignal,
): Promise<SubagentModelSelectionLike> => {
  const request = {
    provider: cmd.provider,
    model: cmd.model,
    ...(cmd.reasoningEffort === undefined ? {} : { reasoningEffort: cmd.reasoningEffort }),
  }
  if (typeof svc.selectModelByUser === 'function') {
    const receipt = await svc.selectModelByUser({ childSessionId: childId, ...request }, signal)
    return receipt?.selected ?? request
  }
  if (typeof svc.selectModel === 'function') {
    const selected = await svc.selectModel(childId, request, { kind: 'user' }, signal)
    return selected ?? request
  }
  throw new Error(t('宿主 subagents 服务未提供 selectModelByUser（需要 rc.1+ dsh-subagent）'))
}

const mergeSelection = (
  cmd: Extract<SubagentModelCommand, { kind: 'model' }>,
  selected: SubagentModelSelectionLike,
): SubagentModelSelectionLike => {
  const effort = selected.reasoningEffort ?? cmd.reasoningEffort
  return {
    provider: selected.provider ?? cmd.provider,
    model: selected.model ?? cmd.model,
    ...(effort === undefined || effort === '' ? {} : { reasoningEffort: effort }),
  }
}

/** Handle one intercepted `/model` line in the subagent chat window. */
export const runSubagentModelCommand = async (
  app: App,
  chat: SubagentChatTarget,
  cmd: SubagentModelCommand,
): Promise<void> => {
  if (cmd.kind === 'invalid') { chat.feed.pushError(cmd.message); return }
  const svc = (app.svc as unknown as (name: string) => SubagentModelServiceLike | undefined)('subagents')
  if (svc === undefined || (typeof svc.selectModelByUser !== 'function' && typeof svc.selectModel !== 'function')) {
    chat.feed.pushError(t('子代理模型切换不可用（subagents 服务未装配 selectModelByUser）'))
    return
  }
  try {
    const selected = await selectSubagentModel(svc, chat.childId, cmd, AbortSignal.timeout(30_000))
    const label = modelLabel(mergeSelection(cmd, selected))
    chat.feed.appendNotice(tf('已切换子代理模型: {0}', [label]))
    const parent = app.slices.sessions.live.get(chat.parentId)
    parent?.feed?.appendNotice?.(tf('➤ 子代理 {label} 模型已切换为 {model}', { label: chat.label, model: label }))
  } catch (err) {
    chat.feed.pushError(`${t('子代理模型切换失败')}: ${(err as Error).message}`)
  }
}
