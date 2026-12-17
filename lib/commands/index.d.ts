import type { App } from '../kernel/app.js';
/** Fill the commands module's App slots and register its commands. */
export { drainPendingInput } from './core.js';
export declare function installCommands(app: App): void;
