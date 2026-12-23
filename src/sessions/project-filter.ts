/**
 * Project cwd matching for `/sessions current`.
 *
 * A session's stored cwd is whatever the host recorded at creation time: it
 * may be a relative path, a symlink (macOS `/tmp` → `/private/tmp`), or a
 * differently-spelled path to the same directory. Comparing raw strings would
 * drop real sessions of the current project; comparing `realpathSync` (with a
 * `path.resolve` fallback when the path no longer exists) keeps the filter
 * honest without throwing on vanished directories.
 *
 * @module dsh-nvim-tui/sessions/project-filter
 */
import { realpathSync } from 'node:fs'
import { resolve } from 'node:path'

/** Canonical absolute path, or null when the input is missing/blank. */
const canonicalCwd = (cwd: string | undefined): string | null => {
  const raw = (cwd ?? '').trim()
  if (raw === '') return null
  const abs = resolve(raw)
  try {
    return realpathSync(abs)
  } catch {
    return abs
  }
}

/** Is `cwd` the same project directory as `currentCwd` (canonical compare)?
 *  Missing cwds never match — a session without a directory cannot be proven
 *  to belong to the current project. */
export const sameProjectCwd = (cwd: string | undefined, currentCwd: string): boolean => {
  const a = canonicalCwd(cwd)
  const b = canonicalCwd(currentCwd)
  return a !== null && b !== null && a === b
}
