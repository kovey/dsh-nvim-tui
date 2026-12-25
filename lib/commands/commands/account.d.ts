import { initializeAccountDefaultModel } from './account-default-model.js';
import type { App } from '../../kernel/app.js';
export { initializeAccountDefaultModel };
/** Injectable seams for tests: opener, clock, and poll timing. */
export interface AccountCommandDeps {
    openExternal?: (url: string) => boolean;
    now?: () => number;
    sleep?: (ms: number) => Promise<void>;
    pollIntervalMs?: number;
    loginTimeoutMs?: number;
}
/** Open one browser URL without waiting for it. Returns false when the platform
 *  has no opener; the caller then prints the URL instead of pretending. */
export declare const openExternal: (url: string) => boolean;
export declare const accountCommand: (app: App, a: string | undefined, deps?: AccountCommandDeps) => Promise<void>;
export declare function installAccountCommand(app: App): void;
