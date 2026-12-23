/** Is `cwd` the same project directory as `currentCwd` (canonical compare)?
 *  Missing cwds never match — a session without a directory cannot be proven
 *  to belong to the current project. */
export declare const sameProjectCwd: (cwd: string | undefined, currentCwd: string) => boolean;
