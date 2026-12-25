import type { App } from '../kernel/app.js';
export type SubagentModelCommand = {
    kind: 'invalid';
    message: string;
} | {
    kind: 'model';
    provider: string;
    model: string;
    reasoningEffort?: string;
};
export interface SubagentModelSelectionLike {
    provider?: string;
    model?: string;
    reasoningEffort?: string;
}
export interface SubagentModelServiceLike {
    selectModelByUser?: (request: {
        childSessionId: string;
        provider: string;
        model: string;
        reasoningEffort?: string;
    }, signal: AbortSignal) => Promise<{
        selected?: SubagentModelSelectionLike;
    } | void>;
    selectModel?: (childId: string, selection: {
        provider: string;
        model: string;
        reasoningEffort?: string;
    }, authority: {
        kind: 'user';
    }, signal: AbortSignal) => Promise<SubagentModelSelectionLike | void>;
}
export interface SubagentChatTarget {
    childId: string;
    parentId: string;
    label: string;
    feed: {
        appendNotice(text: unknown): void;
        pushError(text: unknown): void;
    };
}
/** Parse one chat input. `undefined` = not a /model line (normal message). */
export declare const parseSubagentModelCommand: (text: string) => SubagentModelCommand | undefined;
/** Handle one intercepted `/model` line in the subagent chat window. */
export declare const runSubagentModelCommand: (app: App, chat: SubagentChatTarget, cmd: SubagentModelCommand) => Promise<void>;
