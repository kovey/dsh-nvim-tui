import { type App } from '../../kernel/app.js';
import type { WorkspaceEntityLike } from '../../kernel/types.js';
export interface ImportCommandDeps {
    timeoutMs?: number;
}
/** Pick the target workspace: current workspace (session membership or cwd)
 *  is marked and highlighted; the full registry list is always offered. */
export declare const pickImportWorkspace: (app: App, workspaces: readonly WorkspaceEntityLike[]) => Promise<WorkspaceEntityLike | undefined>;
export declare const importCommand: (app: App, a: string | undefined, deps?: ImportCommandDeps) => Promise<void>;
export declare function installImportCommand(app: App): void;
