import type { App } from '../../kernel/app.js';
import { type McpCommandDeps } from './mcp-actions.js';
export declare const mcpCommand: (app: App, a?: string, deps?: McpCommandDeps) => Promise<void>;
export declare function installMcpCommand(app: App): void;
