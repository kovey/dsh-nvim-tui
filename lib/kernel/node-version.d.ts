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
export declare const NODE_REQUIRED_RANGE = "^24.22.3 || >=26.13.1";
/**
 * Whether `v` satisfies dsh 0.3.0-rc.1's `^24.22.3 || >=26.13.1`:
 * 24.x from 24.22.3 on, no 25.x, 26.x from 26.13.1 on, and every 27+.
 * Unparseable input is unsupported (fail closed).
 */
export declare function nodeVersionSupported(v: string): boolean;
/** stderr message for an unsupported runtime (current version + nvm hint). */
export declare function nodeVersionRejection(v: string): string;
