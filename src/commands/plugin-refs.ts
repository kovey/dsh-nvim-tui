/** `@` completion source for installed plugins.
 *
 *  Mirrors the host's canonical mention grammar
 *  `@[label](dsh-plugin:<package>)`: labels backslash-escape `\` and square
 *  brackets; the package part must be a bare npm package name (entries whose
 *  `moduleName` is a relative/absolute path are skipped — the host resolver
 *  treats those as ordinary text). Candidates are deduplicated by package
 *  name and filtered by the current `@` query. Missing inventory, an empty
 *  snapshot or a throwing service all yield `[]` so file/@session candidates
 *  are never disturbed.
 */
import type { App } from '../kernel/app.js'

export interface PluginRefCandidate {
  path: string
  mention: string
}

const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/u
const MAX_CANDIDATES = 20

export const isPluginPackageName = (value: string): boolean => PACKAGE_NAME.test(value)

/** Escape a mention label the way the host's grammar parses it. */
export const escapePluginLabel = (label: string): string =>
  label.replace(/\\/g, '\\\\').replace(/[\[\]]/g, '\\$&')

/** Canonical mention `@[label](dsh-plugin:<package>)`. */
export const formatPluginMention = (packageName: string, label: string): string =>
  `@[${escapePluginLabel(label)}](dsh-plugin:${packageName})`

const labelOf = (entry: Record<string, unknown>, pkg: string): string => {
  const id = typeof entry['entryId'] === 'string' ? entry['entryId'].trim() : ''
  return id === '' ? pkg : id
}

const matches = (pkg: string, label: string, needle: string): boolean =>
  needle === '' || pkg.toLowerCase().includes(needle) || label.toLowerCase().includes(needle)

/** Pure entry-list → candidate conversion (exported for smoke). */
export const pluginEntriesToCandidates = (
  entries: readonly unknown[],
  query: string,
  limit = MAX_CANDIDATES,
): PluginRefCandidate[] => {
  const needle = (query ?? '').trim().toLowerCase()
  const seen = new Set<string>()
  const out: PluginRefCandidate[] = []
  for (const raw of entries) {
    if (typeof raw !== 'object' || raw === null) continue
    const entry = raw as Record<string, unknown>
    const pkg = typeof entry['moduleName'] === 'string' ? entry['moduleName'].trim() : ''
    if (pkg === '' || !isPluginPackageName(pkg)) continue
    const label = labelOf(entry, pkg)
    if (!matches(pkg, label, needle) || seen.has(pkg)) continue
    seen.add(pkg)
    const display = label === pkg ? label : `${label} · ${pkg}`
    out.push({ path: `🔌 ${display}`, mention: formatPluginMention(pkg, label) })
    if (out.length >= limit) break
  }
  return out
}

/** Live candidates from the optional `pluginInventory` service. */
export const pluginCandidates = async (app: App, query: string): Promise<PluginRefCandidate[]> => {
  try {
    const inv = app.svc('pluginInventory')
    if (typeof inv?.list !== 'function') return []
    const snapshot = await inv.list()
    const entries = Array.isArray(snapshot?.entries) ? snapshot.entries : []
    return pluginEntriesToCandidates(entries, query)
  } catch {
    return []
  }
}
