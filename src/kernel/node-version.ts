/**
 * dsh_tui kernel module: NODE RUNTIME GUARD.
 *
 * dsh 0.3.0-rc.1 declares `engines.node: "^24.22.3 || >=26.13.1"`, but the
 * launcher does not reject older runtimes (`dsh --version` exits 0 on Node
 * 24.18, measured in `docs/RC1-ADAPTATION.md`). Node 24.22.3 also changed
 * truncated-zstd decompression (`Z_BUF_ERROR` instead of an empty buffer), so
 * running rc.1 below the engines floor is unsupported. The runner front-loads
 * the check before createApp/boot and exits with a clear message instead of
 * failing later inside the host.
 *
 * Pure helpers only — `src/index.ts` prints the rejection and exits.
 *
 * @module dsh-nvim-tui/kernel/node-version
 */

/** The Node engines range required by dsh 0.3.0-rc.1 (verbatim). */
export const NODE_REQUIRED_RANGE = '^24.22.3 || >=26.13.1'

/** First supported 24.x release, used in the upgrade hint. */
const RECOMMENDED_NODE = '24.22.3'

type Version = [number, number, number]

/** Parse the leading numeric `major.minor.patch` of a Node version string. */
function parseVersion(v: string): Version | undefined {
  const m = /^v?(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(String(v).trim())
  if (m === null) return undefined
  return [Number(m[1]), Number(m[2] ?? 0), Number(m[3] ?? 0)]
}

const atLeast = (a: Version, b: Version): boolean => {
  if (a[0] !== b[0]) return a[0] > b[0]
  if (a[1] !== b[1]) return a[1] > b[1]
  return a[2] >= b[2]
}

/**
 * Whether `v` satisfies dsh 0.3.0-rc.1's `^24.22.3 || >=26.13.1`:
 * 24.x from 24.22.3 on, no 25.x, 26.x from 26.13.1 on, and every 27+.
 * Unparseable input is unsupported (fail closed).
 */
export function nodeVersionSupported(v: string): boolean {
  const parsed = parseVersion(v)
  if (parsed === undefined) return false
  const major = parsed[0]
  if (major === 24) return atLeast(parsed, [24, 22, 3])
  if (major === 26) return atLeast(parsed, [26, 13, 1])
  return major >= 27
}

/** stderr message for an unsupported runtime (current version + nvm hint). */
export function nodeVersionRejection(v: string): string {
  const current = String(v).trim().replace(/^v/i, '')
  return `dsh-nvim-tui: unsupported Node.js v${current} — dsh 0.3.0-rc.1 requires Node ${NODE_REQUIRED_RANGE}\n` +
    `  switch with: nvm use ${RECOMMENDED_NODE} (or install Node >=26.13.1), then restart dsh.\n`
}
