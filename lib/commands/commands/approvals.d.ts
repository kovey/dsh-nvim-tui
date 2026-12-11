import type { ApprovalRecord } from '../../kernel/app.js';
import type { App } from '../../kernel/app.js';
/**
 * Render the history as float lines. Pure so the smoke suite can pin the
 * format (newest first, stable glyphs) without an App.
 */
export declare const approvalHistoryLines: (all: readonly ApprovalRecord[], max: number) => string[];
/**
 * Settle the approval head when its float could not open.
 *
 * The user never saw the request, so this is NOT a human decision: recording
 * `rejected` would read as "the user said no" in the decision log and in the
 * host audit. `unavailable` is dsh-user-approval's own fail-closed vocabulary
 * for "no UI was shown" (the host normalizes every non-answer to it).
 * Pure so the smoke suite can pin the outcome and the wording without an App.
 */
export declare const settleApprovalFloatFailure: (settle: (outcome: string) => void, notice: (text: string) => void) => void;
export declare const approvalsCommand: (app: App) => Promise<void>;
export declare function installApprovalsCommand(app: App): void;
