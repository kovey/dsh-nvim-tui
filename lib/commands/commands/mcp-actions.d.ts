import type { McpManagerService } from '../../kernel/agent-extra-types.js';
import type { ConnectorImportItem, ConnectorImportSource, ConnectorsService, McpOAuthAttemptViewLike } from '../../kernel/host-extra-types.js';
import type { App } from '../../kernel/app.js';
export interface McpCommandDeps {
    /** Wait for the authorization URL to appear (`startAuthorization` returns
     *  `starting` before discovery completes). 0 disables polling. */
    waitMs?: number;
    pollMs?: number;
    sleep?: (ms: number) => Promise<void>;
}
export interface ConnectorChoice {
    label: string;
    value: string;
    sourceKind: string;
    item: ConnectorImportItem;
}
/** Pure projection of `scanImports()` into float lines + importable choices. */
export declare const connectorImportPlan: (sources: readonly ConnectorImportSource[]) => {
    lines: string[];
    choices: ConnectorChoice[];
};
/** ` /mcp status` authorization suffix (phase + URL/error, never tokens). */
export declare const authorizationStatusText: (attempt: McpOAuthAttemptViewLike | undefined) => string;
export declare const mcpLoginAction: (app: App, manager: McpManagerService | undefined, name: string, deps: McpCommandDeps) => Promise<void>;
export declare const mcpLogoutAction: (app: App, manager: McpManagerService | undefined, name: string) => Promise<void>;
export declare const mcpImportAction: (app: App, connectors: ConnectorsService | undefined) => Promise<void>;
