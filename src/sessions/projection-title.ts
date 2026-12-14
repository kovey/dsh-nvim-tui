/**
 * Persisted session-title read across the projection-cache API generations.
 *
 * dsh 0.3.0-rc1 removed `cachedSnapshot` from both `sessionProjections` and
 * `sessionProjectionCache`; the decoded title is now served by
 * `sessionProjections.getProjectionsFromCache(header, ['title'], …)`. rc4 and
 * older hosts only expose the raw `cachedSnapshot` face. Callers try the rc1
 * face first, then the old face, then the header's own `title`.
 *
 * @module dsh-nvim-tui/sessions/projection-title
 */
/** The two read faces, each optional per host generation. Kept here (not in
 *  kernel/types.ts) because this is the only consumer and the structural seam
 *  is exactly these two methods. */
interface TitleReadFace {
  /** 0.3.0-rc1: decoded projection values by header (zero log I/O). */
  getProjectionsFromCache?: (header: unknown, keys?: readonly string[], options?: { acceptLowerFormatVersion?: boolean }) =>
    { values?: Record<string, unknown> } | undefined
  /** Pre-0.3.0: raw persisted-cache snapshot by header. */
  cachedSnapshot?: (meta: unknown, keys?: string[]) => { values?: Record<string, unknown> } | undefined
}

const titleOf = (snapshot: { values?: Record<string, unknown> } | undefined): string | undefined => {
  const title = snapshot?.values?.['title']
  return typeof title === 'string' && title !== '' ? title : undefined
}

/** rc1 face: decoded projection values, accepting a record written under a
 *  lower Session format version so a rename survives a format bump. */
const fromProjections = (services: readonly (TitleReadFace | undefined)[], header: unknown): string | undefined => {
  for (const service of services) {
    const read = service?.getProjectionsFromCache
    if (read === undefined) continue
    try {
      const title = titleOf(read.call(service, header, ['title'], { acceptLowerFormatVersion: true }))
      if (title !== undefined) return title
    } catch { /* fail-soft: try the next service/face */ }
  }
  return undefined
}

/** rc4 face: raw persisted-cache snapshot (zero log I/O). */
const fromSnapshots = (services: readonly (TitleReadFace | undefined)[], header: unknown): string | undefined => {
  for (const service of services) {
    const read = service?.cachedSnapshot
    if (read === undefined) continue
    try {
      const title = titleOf(read.call(service, header, ['title']))
      if (title !== undefined) return title
    } catch { /* fail-soft: try the next service/face */ }
  }
  return undefined
}

/** Read the cached `title` projection of one persisted session header. */
export const cachedSessionTitle = (services: readonly (TitleReadFace | undefined)[], header: unknown): string | undefined =>
  fromProjections(services, header) ?? fromSnapshots(services, header)
