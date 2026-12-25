/** Official-equivalent default model initialization after DeepSeek account
 *  sign-in. Mirrors `initializeDefaultModel` in dsh-api-settings-controller:
 *  keep the current default when any non-account configurable provider has a
 *  configured API-key reference; otherwise save the first `deepseek-account`
 *  catalog model, retaining a saved account model and its reasoning effort
 *  while the account listing still names it. Never reads or prints a token. */
import type { App, ServiceMap } from '../../kernel/app.js'
import type { LlmService, ModelSelection } from '../../kernel/types.js'

export const ACCOUNT_PROVIDER_ID = 'deepseek-account'

export type DefaultModelInitStatus =
  | 'switched'
  | 'retained-provider-key'
  | 'retained-saved'
  | 'no-models'
  | 'credentials-unavailable'
  | 'error'

export interface DefaultModelInitResult {
  status: DefaultModelInitStatus
  model?: string
  reasoningEffort?: string
}

const REF_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/

const isModelSelection = (value: unknown): value is ModelSelection => {
  const candidate = value as Partial<ModelSelection> | null | undefined
  return typeof candidate?.currentSelection === 'function' && typeof candidate?.saveSelection === 'function'
}

/** Resolve the host default-model service through runtimeCtx (canonical for the
 *  TUI) or the typed service registry (tests and alternate compositions). */
const defaultModelOf = (app: App): ModelSelection | undefined => {
  const rt = app.runtimeCtx as { agentDefaultModel?: unknown; get?: (name: string) => unknown } | undefined
  if (isModelSelection(rt?.agentDefaultModel)) return rt.agentDefaultModel
  if (isModelSelection(rt?.get?.('agentDefaultModel'))) return rt.get('agentDefaultModel') as ModelSelection
  const viaSvc = typeof app.svc === 'function' ? app.svc('agentDefaultModel') : undefined
  return isModelSelection(viaSvc) ? viaSvc : undefined
}

const profileAt = (value: unknown, path: readonly string[]): unknown => {
  let profile = value
  for (const key of path) {
    if (profile === null || typeof profile !== 'object') return undefined
    profile = Reflect.get(profile, key)
  }
  return profile
}

interface SettingsNamespaceLike { ns?: string; value?: unknown }
interface ConfigurableProviderLike { provider?: string; settingsNs?: string; settingsPath?: readonly string[] }

/** Extract `apiKeyEnv` from one provider profile, following the provider
 *  directory's settingsPath from the namespace section root (official shape:
 *  llm-pi-ai keeps every route under `providers.<route>`). */
const apiKeyEnvOf = (namespaces: SettingsNamespaceLike[], provider: ConfigurableProviderLike): string | undefined => {
  if (provider.settingsNs === undefined || provider.settingsNs === '') return undefined
  const section = namespaces.find((entry) => entry.ns === provider.settingsNs)?.value
  const profile = profileAt(section, provider.settingsPath ?? [])
  if (profile === null || typeof profile !== 'object') return undefined
  const ref = Reflect.get(profile, 'apiKeyEnv')
  return typeof ref === 'string' && ref !== '' ? ref : undefined
}

const credentialConfigured = async (
  credentials: NonNullable<ServiceMap['credentials']>,
  ref: string,
): Promise<boolean> => {
  if (!REF_NAME.test(ref)) return false
  const info = await credentials.describe?.(ref)
  return info?.configured === true
}

/** Official `hasProviderApiKey`: true when any non-account configurable provider
 *  names an apiKeyEnv whose credential reference is configured. undefined when
 *  settings/credentials are absent or unreadable — callers must not overwrite
 *  the default in that case (fail closed). */
const hasConfiguredProviderApiKey = async (app: App, llm: LlmService): Promise<boolean | undefined> => {
  const settings = app.svc('settings')
  const credentials = app.svc('credentials')
  if (typeof settings?.describe !== 'function' || typeof credentials?.describe !== 'function') return undefined
  try {
    const namespaces = settings.describe({ redactSecrets: true })
    for (const provider of llm.listConfigurableProviders?.() ?? []) {
      if (provider.provider === ACCOUNT_PROVIDER_ID) continue
      const ref = apiKeyEnvOf(namespaces, provider)
      if (ref === undefined) continue
      if (await credentialConfigured(credentials, ref)) return true
    }
    return false
  } catch {
    return undefined
  }
}

const modelEntry = (item: NonNullable<Awaited<ReturnType<NonNullable<LlmService['listModels']>>>>[number]): { id: string; defaultEffort?: string } | undefined => {
  const id = typeof item?.id === 'string' ? item.id : ''
  if (id === '' || id === 'undefined') return undefined
  const reasoning = (item as { reasoning?: { defaultEffort?: unknown } }).reasoning
  const defaultEffort = reasoning?.defaultEffort
  return typeof defaultEffort === 'string' && defaultEffort !== '' ? { id, defaultEffort } : { id }
}

const accountModelEntries = async (llm: LlmService): Promise<Array<{ id: string; defaultEffort?: string }>> => {
  if (typeof llm.listModels !== 'function') return []
  try {
    const listed = await llm.listModels(ACCOUNT_PROVIDER_ID)
    const entries: Array<{ id: string; defaultEffort?: string }> = []
    for (const item of listed ?? []) {
      const entry = modelEntry(item)
      if (entry !== undefined) entries.push(entry)
    }
    return entries
  } catch {
    return []
  }
}

/** Official-equivalent `initializeDefaultModel`: call after sign-in succeeds. */
export const initializeAccountDefaultModel = async (app: App): Promise<DefaultModelInitResult> => {
  const llm = app.svc('llm')
  if (llm === undefined) return { status: 'credentials-unavailable' }
  const providerKey = await hasConfiguredProviderApiKey(app, llm)
  if (providerKey === undefined) return { status: 'credentials-unavailable' }
  if (providerKey) return { status: 'retained-provider-key' }
  const models = await accountModelEntries(llm)
  const first = models[0]
  if (first === undefined) return { status: 'no-models' }
  const defaultModel = defaultModelOf(app)
  if (defaultModel === undefined) return { status: 'error' }
  let saved: ReturnType<ModelSelection['currentSelection']> | undefined
  try { saved = defaultModel.currentSelection() } catch { saved = undefined }
  if (saved?.provider === ACCOUNT_PROVIDER_ID && models.some((entry) => entry.id === saved.model)) {
    return {
      status: 'retained-saved',
      model: saved.model,
      ...(saved.reasoningEffort === undefined ? {} : { reasoningEffort: saved.reasoningEffort }),
    }
  }
  const next = {
    provider: ACCOUNT_PROVIDER_ID,
    model: first.id,
    ...(first.defaultEffort === undefined ? {} : { reasoningEffort: first.defaultEffort }),
  }
  try {
    await defaultModel.saveSelection(next)
  } catch {
    return { status: 'error', model: first.id }
  }
  return {
    status: 'switched',
    model: first.id,
    ...(first.defaultEffort === undefined ? {} : { reasoningEffort: first.defaultEffort }),
  }
}
