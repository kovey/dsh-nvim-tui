/**
 * rc.3 `user-questions` timeout surface — the shape shared by the host-event
 * handler + question queue ops (src/commands/questions-timeout.ts) and the
 * nvim float (`show_questions` / `questions_set_timeout` /
 * `questions_close_silent`). Two paths share the countdown UI: blocking
 * `timeout: { id }` (`watchTimeout` / `holdTimeout`) and timed
 * `wait: { callId, timed: true }` (`attachWait` claim).
 *
 * Kernel-internal and dependency-free on purpose: app.ts imports these types,
 * so importing app.ts back here would close an import cycle (the standards
 * cycle rule and scripts/check-arch.mjs both reject one).
 *
 * @module dsh-nvim-tui/question-timeout
 */
/** Fold one `watchTimeout` frame into the entry's state.
 *  @returns whether the state changed (the caller then pushes it to the float). */
export function applyQuestionTimeoutFrame(entry, frame) {
    if (frame === null || typeof frame !== 'object')
        return false;
    const f = frame;
    const prev = entry.timeout ?? { held: false };
    if (f.held === true) {
        if (prev.held)
            return false;
        entry.timeout = { ...prev, held: true, deadlineAt: undefined };
        return true;
    }
    if (typeof f.remainingMs !== 'number' || !Number.isFinite(f.remainingMs))
        return false;
    const ms = Math.max(0, f.remainingMs);
    entry.timeout = { ...prev, remainingMs: ms, held: false, deadlineAt: Date.now() + ms };
    return true;
}
/** Fold one `attachWait` frame (`{ remainingMs }`) into the entry's state.
 *  A timed wait has no state until its first frame arrives (no frame → legacy
 *  float); the state carries `mode: 'timed'` + `canHold: true` so `h` can hold
 *  the claim locally. A held wait ignores late frames — the countdown must
 *  never restart after a hold.
 *  @returns whether the state changed (the caller then pushes it to the float). */
export function applyQuestionAttachFrame(entry, frame) {
    if (frame === null || typeof frame !== 'object')
        return false;
    const f = frame;
    if (typeof f.remainingMs !== 'number' || !Number.isFinite(f.remainingMs))
        return false;
    if (entry.timeout?.held === true)
        return false;
    const ms = Math.max(0, f.remainingMs);
    entry.timeout = { mode: 'timed', canHold: true, held: false, remainingMs: ms, deadlineAt: Date.now() + ms };
    return true;
}
/** Payload for Lua `show_questions(qs, timeout)` / `questions_set_timeout`.
 *  Absent fields are OMITTED (never null: msgpack null reaches Lua as the
 *  `vim.NIL` userdata). `remainingMs` is recomputed from `deadlineAt` so a
 *  queued entry promoted later starts from the true remainder. `mode` tells
 *  the float whether a 0 countdown must notify the runner (`timed` only). */
export function questionTimeoutPayload(state) {
    const payload = { held: state.held, canHold: state.canHold === true };
    if (state.mode !== undefined)
        payload['mode'] = state.mode;
    if (state.held)
        return payload;
    const left = state.deadlineAt === undefined ? state.remainingMs : Math.max(0, state.deadlineAt - Date.now());
    if (typeof left === 'number')
        payload['remainingMs'] = left;
    return payload;
}
