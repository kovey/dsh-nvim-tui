/**
 * rc.3 `user-questions` timeout surface: the `user-questions/request` host
 * handler, the `dsh-questions-hold` / `dsh-questions-timeout-expired`
 * notification bodies and the question queue ops (head float + FIFO queue).
 * Kept in its own module so core.ts's ratchet-approved line budget (and the
 * function-length baselines of registerHostEventHandlers /
 * registerNotifications) never grows.
 *
 * Two paths share one countdown UI: blocking `timeout: { id }` observes the
 * host deadline via `watchTimeout` and holds it via `holdTimeout`; timed
 * `wait: { callId, timed: true }` claims the foreground wait via `attachWait`
 * (host deadline paused while open), holds by keeping the claim, and releases
 * the claim at 0 so the host deadline fires. Missing service / method / agent
 * degrades to the legacy float (answerable, no countdown / `[h]`).
 *
 * @module dsh-nvim-tui/questions-timeout
 */
import type { App } from '../kernel/app.js';
/** `user-questions/request` waterfall claim (queue-aware: head/tail split
 *  lives in the agent slice ops). Answered / cancelled / aborted settles all
 *  stop the host stream (watcher or attach claim) through the entry's
 *  resolve/reject wrappers. */
export declare function handleQuestionsRequest(app: App, request: unknown, next: unknown): unknown;
/** `dsh-questions-hold` notification (`h` on the question float): invoke the
 *  head entry's hold callback; returns whether the host actually held. */
export declare function holdQuestionsTimeout(app: App): boolean;
/** `dsh-questions-timeout-expired` notification: a TIMED float's countdown
 *  reached 0 unheld. Release the attach claim (abort the stream) so the host
 *  deadline fires on its own → pending result → request signal abort →
 *  `abortQuestions` silently closes the float. Held waits, blocking
 *  `timeout.id` requests and a missing head are no-ops.
 *  @returns whether a claim was released. */
export declare function expireQuestionsWait(app: App): boolean;
/** The questions queue ops (agent slice): the head float plus the FIFO queue
 *  concurrent parent/subagent requests share. Owns the questions head/queue
 *  state (registered in scripts/check-arch.mjs STATE_OWNERS for `agent`).
 *  `abortQuestions` is the programmatic settle (rc.3 deadline expiry / caller
 *  `signal` abort): only a HEAD abort owns the float — it is closed silently
 *  BEFORE the queue advances; a queued entry never had one. Answers / cancels
 *  are closed by the Lua float itself (no silent close needed). */
export declare function installQuestionsQueue(app: App): void;
