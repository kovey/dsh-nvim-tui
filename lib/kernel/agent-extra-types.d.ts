/** rc.2-only host types kept out of kernel/types to avoid growing its already
 *  oversized export surface. Consumers import from here directly.
 *
 *  `SubagentListEntry.kind` is NOT always present: rc.2's recursive
 *  `listDescendants` tags every row, while rc.1's direct `listChildren` returns
 *  the raw `{ id, createdAt, mode, label? }` catalog rows untagged. Consumers
 *  must therefore treat "no kind + a catalog mode" as a child row. */
export interface SubagentListEntry {
    kind?: 'child' | 'diagnostic';
    id: string;
    label?: string;
    name?: string;
    path?: string;
    depth?: number;
    parentId?: string;
    activity?: string;
    mode?: string;
    reason?: string;
    hasChildren?: boolean;
    createdAt?: number;
}
export interface AgentTeamTaskView {
    id: string;
    revision?: number;
    subject: string;
    description?: string;
    status: 'pending' | 'in_progress' | 'completed' | 'deleted' | string;
    ownerId?: string;
    ownerName?: string;
    blockedBy?: string[];
    writeScopes?: string[];
    ready?: boolean;
    writeScopeWarnings?: string[];
}
export interface AgentTeamsService {
    isEnabled(agent: unknown): boolean;
    setEnabled(agent: unknown, enabled: boolean, signal?: AbortSignal): Promise<void>;
    listTasks(agent: unknown): AgentTeamTaskView[];
}
export interface CreatedWorktree {
    path: string;
    branch: string;
    baseCommit: string;
    repositoryRoot: string;
}
export interface WorktreeCreation {
    worktree: CreatedWorktree;
    owned: boolean;
}
export interface WorktreeEnterRequest {
    name: string;
}
export interface EnteredWorktree {
    path: string;
    branch?: string;
    repositoryRoot: string;
}
export interface WorktreeService {
    create(agent: unknown, request?: {
        name?: string;
        from?: string;
        fetch?: boolean;
    }, signal?: AbortSignal): Promise<CreatedWorktree>;
    restore(agent: unknown, request: {
        path: string;
        branch: string;
        baseCommit: string;
        repositoryRoot: string;
    }, signal?: AbortSignal): Promise<{
        path: string;
        branchRecreated: boolean;
    }>;
    enter?(agent: unknown, request: WorktreeEnterRequest, signal?: AbortSignal): Promise<EnteredWorktree>;
    exit?(agent: unknown, signal?: AbortSignal): Promise<CreatedWorktree | EnteredWorktree>;
}
import type { McpOAuthAttemptViewLike } from './host-extra-types.js';
export interface McpManagedServerView {
    name: string;
    configured?: boolean;
    status?: {
        state?: string;
        reason?: string;
        lastError?: string;
        [key: string]: unknown;
    } | undefined;
    /** Latest explicit authorization attempt for an OAuth entry (rc.3). */
    authorization?: McpOAuthAttemptViewLike | undefined;
}
export interface McpManagerService {
    list(): McpManagedServerView[];
    restart(name: string): Promise<void>;
    /** 0.3.0-rc1 probe seam: the caller owns cancellation. */
    probeFromClient?: (name: string, signal: AbortSignal) => Promise<unknown>;
    /** Pre-0.3.0 probe seam (removed from the rc1 remote surface). */
    probe?(name: string, options?: {
        signal?: AbortSignal;
    }): Promise<unknown>;
    /** rc.3 explicit OAuth authorization (`/mcp login`). */
    startAuthorization?: (name: string) => Promise<McpOAuthAttemptViewLike>;
    cancelAuthorization?: (name: string, id: string) => Promise<void>;
    /** rc.3 sign-out (`/mcp logout`): drains work then deletes the local grant. */
    signOut?: (name: string) => Promise<void>;
}
