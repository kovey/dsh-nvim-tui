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
import type { App } from '../kernel/app.js';
export interface PluginRefCandidate {
    path: string;
    mention: string;
}
export declare const isPluginPackageName: (value: string) => boolean;
/** Escape a mention label the way the host's grammar parses it. */
export declare const escapePluginLabel: (label: string) => string;
/** Canonical mention `@[label](dsh-plugin:<package>)`. */
export declare const formatPluginMention: (packageName: string, label: string) => string;
/** Pure entry-list → candidate conversion (exported for smoke). */
export declare const pluginEntriesToCandidates: (entries: readonly unknown[], query: string, limit?: number) => PluginRefCandidate[];
/** Live candidates from the optional `pluginInventory` service. */
export declare const pluginCandidates: (app: App, query: string) => Promise<PluginRefCandidate[]>;
