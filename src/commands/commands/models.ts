/** dsh_tui command: /models — one command per file (self-registering,
 *  wired by the commands module index). */
import { t, tf } from '../../kernel/i18n.js'
import { applyModelSelection } from '../core.js'
import type { LlmService } from '../../kernel/types.js'
import type { App } from '../../kernel/app.js'

/** Resolve the llm service through the typed registry or the runtime context
 *  (fake hosts in tests may expose only one of the two access paths). */
export const llmServiceOf = (app: App): LlmService | undefined => {
  const viaSvc = typeof app.svc === 'function' ? app.svc('llm') : undefined
  if (viaSvc !== undefined) return viaSvc
  return app.runtimeCtx?.get?.('llm') as LlmService | undefined
}

/** Settings namespace for one provider route. The route id and the settings
 *  section name are NOT derivable from each other — 0.1.5 ships provider
 *  `deepseek-official` with ns `llm-deepseek` — so resolve it from the host's
 *  configurable-provider directory instead of guessing `llm-<id>` only. */
export const providerSettingsNs = (app: App, providerId: string): string | undefined => {
  const llm = llmServiceOf(app)
  try {
    for (const p of llm?.listConfigurableProviders?.() ?? []) {
      const id = String((p as { provider?: unknown })?.provider ?? '')
      const ns = String((p as { settingsNs?: unknown })?.settingsNs ?? '')
      if (id === providerId && ns !== '') return ns
    }
  } catch {}
  return undefined
}

/** Model ids out of one `models` list. Entries are either bare strings or
 *  `{ id, ... }` profile objects — both spellings are accepted by the
 *  adapters, and a bare string's `.id` is undefined (since 0.6.x that used to
 *  stringify as "undefined" and had to be filtered out). */
const modelIds = (list: unknown): string[] => {
  if (!Array.isArray(list)) return []
  return list
    .map((m) => (typeof m === 'string' ? m : String((m as { id?: unknown } | undefined)?.id ?? '')))
    .filter((x) => x !== '' && x !== 'undefined')
}

/** Model ids out of one settings section value. Three shapes are live, and the
 *  newest one is why /models showed only an informational provider row:
 *  a bare array, `{ models: [...] }` (llm-deepseek & co), and the pi-ai
 *  adapter's `{ providers: { <route>: { models: [...] } } }` — there ONE
 *  settings section holds EVERY route, so the route key has to match exactly;
 *  a sibling route's catalog is not this provider's.
 *
 *  A route narrowed with `modelOverrides` only (no `models` list) is NOT a
 *  catalog: overrides tweak entries of a shipped catalog without naming the
 *  served set, so those dict keys must never be reported as the route's
 *  models. Doing so made /models list a subset and /model reject every
 *  installed model that was not overridden. Anything unrecognized yields []
 *  (never a throw): the catalog read is best-effort and an empty list just
 *  keeps the informational row. */
const sectionModelIds = (value: unknown, providerId: string): string[] => {
  if (Array.isArray(value)) return modelIds(value)
  if (value === null || typeof value !== 'object') return []
  const top = modelIds((value as { models?: unknown }).models)
  if (top.length > 0) return top
  const providers = (value as { providers?: unknown }).providers
  if (providers === null || typeof providers !== 'object' || Array.isArray(providers)) return []
  const profile: unknown = (providers as Record<string, unknown>)[providerId]
  if (profile === null || typeof profile !== 'object') return []
  return modelIds((profile as { models?: unknown }).models)
}

/** Model ids configured for one provider — read from its settings section (the
 *  same catalog the vision-model switch, /model's validation and the /settings
 *  overview use). The section is resolved through {@link providerSettingsNs}
 *  (or the `llm-<provider>` fallback). Best-effort: returns [] when the section
 *  is absent or the schema is unrecognized; never throws. */
export const configuredModels = (app: App, providerId: string, settingsNs?: string): string[] => {
  const settings = app.svc('settings')
  if (typeof settings?.describe !== 'function') return []
  const wanted = new Set<string>([`llm-${providerId}.models`])
  if (settingsNs !== undefined && settingsNs !== '') wanted.add(settingsNs)
  try {
    for (const d of settings.describe()) {
      if (d.ns === undefined || !wanted.has(d.ns)) continue
      const ids = sectionModelIds(d.value, providerId)
      if (ids.length > 0) return ids
    }
  } catch { /* catalog read is best-effort */ }
  return []
}

/** Catalog for one provider: `deepseek-account` advertises its served models
 *  dynamically through `llm.listModels` (the account /models listing), while
 *  every other provider keeps the static settings catalog. Best-effort: an
 *  absent/empty/failed listing yields [] (never throws). */
export const providerCatalogModels = async (app: App, providerId: string, settingsNs?: string): Promise<string[]> => {
  if (providerId !== 'deepseek-account') return configuredModels(app, providerId, settingsNs)
  const llm = llmServiceOf(app)
  if (typeof llm?.listModels !== 'function') return []
  try {
    return modelIds(await llm.listModels(providerId))
  } catch {
    return []
  }
}

/** One switchable model row (`switch:{provider,model}`). The capability marker
 *  shows what the HOST believes about image input: "my config says it supports
 *  images but the runtime disagrees" is otherwise unfalsifiable from the TUI —
 *  the switch silently falls through to a text model and the user only sees the
 *  adapter's refusal. Split out of the catalog loop so that loop stays at the
 *  repository's nesting limit (standards: maxDepth). */
const modelRow = async (
  app: App,
  providerId: string,
  model: string,
  selected: { provider: string; model: string },
): Promise<{ label: string; value: string }> => {
  const isCur = selected.provider === providerId && selected.model === model
  const info = await app.svc('llm')?.resolveModelInfo(providerId, model).catch(() => undefined)
  const mods = (info as { inputModalities?: readonly string[] } | undefined)?.inputModalities
  const cap = mods === undefined ? ' ?' : mods.includes('image') ? ' 🖼' : ''
  return {
    label: `    ${isCur ? '▸ ' : ' '}${model}${isCur ? '（当前）' : ''}${cap}`,
    value: `switch:${JSON.stringify({ provider: providerId, model })}`,
  }
}

/** Shared catalog rows for the /models directory AND the /model picker:
 *  current header (`act:current`), provider group rows (`prov:<id>`),
 *  switchable model rows (`switch:{provider,model}`). null = llm service
 *  absent; [] = no providers registered. */
export const modelCatalogRows = async (app: App): Promise<Array<{ label: string; value: string; active?: boolean }> | null> => {
  const sel = app.slices.agent.currentSelection()
  const llm = llmServiceOf(app)
  if (llm === undefined) return null
  const live = llm.listProviders?.() ?? []
  const configurable = llm.listConfigurableProviders?.() ?? []
  if (live.length === 0 && configurable.length === 0) return []
  const rows: Array<{ label: string; value: string; active?: boolean }> = [{
    label: `▸ 当前模型: ${sel.provider}/${sel.model}${sel.reasoningEffort ? ` ◎${sel.reasoningEffort}` : ''}`,
    value: 'act:current',
    active: true,
  }]
  const liveIds = new Set<string>()
  for (const p of live) {
    const id = String(p.id ?? p.provider ?? '?')
    liveIds.add(id)
    const models = await providerCatalogModels(app, id, providerSettingsNs(app, id))
    if (models.length > 0) {
      rows.push({ label: `● ${id} · ${String(p.name ?? '')}`, value: `prov:${id}` })
      for (const m of models) {
        rows.push(await modelRow(app, id, m, sel))
      }
    } else {
      rows.push({ label: tf('● {0} · {1}（用 /model {2}/<模型名> 切换）', [id, String(p.name ?? ''), id]), value: `prov:${id}` })
    }
  }
  for (const p of configurable) {
    const pid = String(p.provider ?? '?')
    if (liveIds.has(pid)) continue
    rows.push({
      label: tf('○ {0} · {1} · 未装配（配置段 {2}）', [pid, String(p.displayName ?? ''), String(p.settingsNs ?? '?')]),
      value: `prov:${pid}`,
    })
  }
  return rows
}

/** /models — provider/model catalog popup (sessions-style browse + act):
 *  current selection, live providers with their configured models
 *  (Enter switches), and not-yet-assembled providers pointing at their
 *  settings section. */
export const modelsCommand = async (app: App): Promise<void> => {
  const sel = app.slices.agent.currentSelection()
  const rows = await modelCatalogRows(app)
  if (rows === null) {
    app.notice(t('（llm 服务未装配）'))
    return
  }
  if (rows.length === 0) {
    app.notice(t('（没有已注册的 provider；用 /settings 查看模型配置）'))
    return
  }
  const picked = await app.openPicker(t('模型目录（Enter 切换 · 🖼 = 宿主认为支持图像）'), rows)
  if (picked === null) return
  if (picked === 'act:current') {
    app.notice(t('已是当前模型'))
    return
  }
  if (picked.startsWith('switch:')) {
    try {
      await applyModelSelection(app, { ...JSON.parse(picked.slice(7)), reasoningEffort: sel.reasoningEffort })
    } catch (err) {
      app.notice(tf('模型切换失败: {0}', [(err as Error).message]))
    }
    return
  }
  // prov:<id>: informational rows (unconfigured / non-enumerable providers).
  app.notice(t('该 provider 未装配或模型目录不可枚举（settings.yaml 配置后 /restart）'))
}

export function installModelsCommand(app: App): void {
  app.registerCommands([{ name: '/models', desc: t('模型/供应商目录'), usage: t('模型目录'), group: t('模型'), fn: () => modelsCommand(app) }])
}
