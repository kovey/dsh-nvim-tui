/**
 * rc.3 `user-questions` blocking timeout: the `user-questions/request` host
 * handler, the `dsh-questions-hold` notification body and the question queue
 * ops (head float + FIFO queue). Kept in its own module so core.ts's
 * ratchet-approved line budget (and the function-length baseline of
 * registerHostEventHandlers / registerNotifications) never grows.
 *
 * Degrades to the legacy behavior — a timed request still shows the old float
 * and stays answerable / cancellable — when the host exposes no
 * `userQuestions` service, no `watchTimeout`, or no `holdTimeout`.
 *
 * @module dsh-nvim-tui/questions-timeout
 */
import type { App } from '../kernel/app.js';
/** `user-questions/request` waterfall claim (queue-aware: head/tail split
 *  lives in the agent slice ops). Answered / cancelled / aborted settles all
 *  stop the watcher through the entry's resolve/reject wrappers. */
export declare function handleQuestionsRequest(app: App, request: unknown, next: unknown): unknown;
/** `dsh-questions-hold` notification (`h` on the question float): invoke the
 *  head entry's hold callback; returns whether the host actually held. */
export declare function holdQuestionsTimeout(app: App): boolean;
/** The questions queue ops (agent slice): the head float plus the FIFO queue
 *  concurrent parent/subagent requests share. Owns the questions head/queue
 *  state (registered in scripts/check-arch.mjs STATE_OWNERS for `agent`).
 *  `abortQuestions` is the programmatic settle (rc.3 deadline expiry / caller
 *  `signal` abort): only a HEAD abort owns the float — it is closed silently
 *  BEFORE the queue advances; a queued entry never had one. Answers / cancels
 *  are closed by the Lua float itself (no silent close needed). */
export declare function installQuestionsQueue(app: App): void;
