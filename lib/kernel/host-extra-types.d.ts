/** rc.3 host service faces for /import deepseek and /mcp login/import, kept
 *  in their own kernel module so `agent-extra-types.ts` stays under the
 *  structural export budget. All shapes are structural — the TUI never
 *  statically imports these host packages. */
/** rc.3 explicit MCP OAuth attempt view (`dsh-mcp-client`). Only the fields
 *  the TUI renders — no tokens/secrets cross this seam. */
export interface McpOAuthAttemptViewLike {
    id?: string;
    phase?: string;
    authorizationUrl?: string;
    lastError?: string;
}
/** One server found by the Connectors import scan (`connectors.scanImports`). */
export interface ConnectorImportItem {
    id: string;
    digest: string;
    name: string;
    project?: string | undefined;
    command?: string | undefined;
    disabled?: boolean | undefined;
    blocked?: {
        kind?: string;
        detail?: string;
        problems?: readonly string[];
    } | undefined;
}
export interface ConnectorImportSource {
    kind: 'codex' | 'claude-code' | string;
    path: string;
    state: 'missing' | 'unreadable' | 'read' | string;
    reason?: string | undefined;
    servers?: readonly ConnectorImportItem[] | undefined;
}
export interface ConnectorImportPick {
    id: string;
    digest: string;
}
export interface ConnectorImportResult {
    id: string;
    status: 'imported' | 'skipped' | 'failed' | string;
    message?: string | undefined;
}
/** Host `connectors` service (dsh-client-ui-connectors host half). */
export interface ConnectorsService {
    scanImports?: () => Promise<readonly ConnectorImportSource[]>;
    importServers?: (picks: readonly ConnectorImportPick[]) => Promise<readonly ConnectorImportResult[]>;
}
/** One NDJSON line of the DeepSeek chat-import account route (rc.3). */
export type DeepseekImportLine = {
    type: 'export';
    state: 'requesting' | 'waiting' | string;
} | {
    type: 'download';
    received: number;
    total: number | null;
} | {
    type: 'progress';
    done: number;
    total: number;
} | {
    type: 'outcome';
    outcome: DeepseekImportOutcome;
};
export interface DeepseekImportResult {
    workspaceId: string;
    workspacePath?: string | undefined;
    sessionIds: string[];
    conversationCount?: number | undefined;
    omittedByLimit?: number | undefined;
    skipped?: ReadonlyArray<{
        conversationId?: string;
        title?: string | null;
        reason?: string;
    }> | undefined;
}
export type DeepseekImportOutcome = {
    ok: true;
    value: DeepseekImportResult;
    reusedExportAt?: number | undefined;
} | {
    ok: false;
    error: {
        reason?: string | undefined;
        message?: string | undefined;
    };
};
/** rc.3 DeepSeek chat-import service (`ctx.deepseekChatImport`). */
export interface DeepseekChatImportServiceLike {
    limits?: (signal: AbortSignal) => unknown;
}
export interface ConnectionFetchHandlerLike {
    fetch: (request: Request, peer: unknown) => Promise<Response>;
}
/** Host connection service (`ctx.connection`, dsh-client-connection). */
export interface HostConnectionLike {
    browserPeer?: unknown;
    createSharedFetchHandler?: (channel: '/api') => ConnectionFetchHandlerLike;
}
