import type { App } from '../../kernel/app.js';
export type ChangesActionVerb = 'stage' | 'unstage' | 'commit' | 'discard';
export interface ParsedChangesAction {
    verb: ChangesActionVerb;
    rest: string;
}
/** Parse `/changes <verb> <rest...>`; anything else is the legacy view path. */
export declare const parseChangesAction: (raw: string) => ParsedChangesAction | undefined;
/** Exact argv for one git invocation rooted at `cwd` (exported for smoke). */
export declare const changesGitArgv: (cwd: string, args: readonly string[]) => string[];
export declare const parsePathArgs: (rest: string) => string[];
export type ChangesActionPlan = {
    argv: string[];
    targets: string[];
    message: string;
} | {
    error: string;
};
/** Build the git argv for one parsed action; validation errors are notices. */
export declare const changesActionPlan: (cwd: string, verb: ChangesActionVerb, rest: string) => ChangesActionPlan;
/** First non-empty line of a git error (stderr preferred over the stack). */
export declare const gitErrorText: (err: unknown) => string;
export declare const isGitWorkTree: (cwd: string) => boolean;
/** Run one `/changes` subcommand on `cwd`. Returns false when `raw` is not a
 *  subcommand (the caller then falls through to the existing view). */
export declare const runChangesAction: (app: App, cwd: string, raw: string) => Promise<boolean>;
