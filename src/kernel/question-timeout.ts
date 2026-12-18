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

/** One queued user-question waterfall entry (`user-questions/request`). */
export interface QuestionsEntry {
  questions: unknown[]
  resolve: (v: { answers: unknown[] }) => void
  reject: (e: Error) => void
  cancelled?: boolean
  /** rc.3 blocking-timeout state: absent on legacy requests (no `timeout.id`)
   *  and when the host service exposes neither timeout method. */
  timeout?: QuestionTimeoutState | undefined
  /** The `h` key: hold the host deadline. true = held (float switches),
   *  false = the host refused / nothing to hold (never claim "held"). */
  hold?: (() => boolean) | undefined
  /** Aborts the host stream on answer / cancel / abort / teardown: the
   *  `watchTimeout` observer (blocking `timeout.id`) or the `attachWait`
   *  claim stream (timed wait — closing it releases the host deadline). */
  watchAbort?: AbortController | undefined
}

/** Which host timeout surface owns a question's countdown. `blocking` =
 *  `timeout.id` + `watchTimeout` (host owns the deadline); `timed` =
 *  foreground `wait: { callId, timed: true }` + `attachWait` (the TUI holds
 *  the claim, so its countdown reaching 0 must release the claim). */
export type QuestionTimeoutMode = 'blocking' | 'timed'

/** What the question float currently shows for one timed request. */
export interface QuestionTimeoutState {
  /** Timeout surface that produced this state (absent on pre-timed payloads). */
  mode?: QuestionTimeoutMode | undefined
  /** Remaining duration from the latest `{ remainingMs }` frame (ms). */
  remainingMs?: number | undefined
  /** Host confirmed expiry is permanently disabled (`{ held: true }`). */
  held: boolean
  /** `holdTimeout` exists → the float offers the `[h]` hint. */
  canHold?: boolean | undefined
  /** Local epoch-ms deadline derived from `remainingMs`, so a QUEUED entry
   *  starts its countdown from the true remainder when it becomes the head. */
  deadlineAt?: number | undefined
}

/** The active (head) question waterfall: its settle pair plus the entry
 *  itself — the `h` key reads `entry.hold` off it. */
export interface QuestionsResolve {
  resolve: (v: { answers: unknown[] }) => void
  reject: (e: Error) => void
  entry: QuestionsEntry
}

/** Frames of `userQuestions.watchTimeout` (rc.3). */
export type QuestionTimeoutFrame = { remainingMs: number } | { held: true }

/** `dsh-user-questions` service surface the TUI consumes (rc.3+). All
 *  methods are optional: rc.1/rc.2 hosts expose no timeout surface at all. */
export interface UserQuestionsService {
  watchTimeout?: (agent: unknown, id: unknown, signal: AbortSignal) => AsyncIterable<QuestionTimeoutFrame>
  holdTimeout?: (agent: unknown, id: unknown) => boolean
  /** Timed foreground wait claim: an open stream claims the wait (host
   *  deadline paused), yields one Host-computed `{ remainingMs }` frame, and
   *  releases the claim when it closes / aborts (host timer resumes). */
  attachWait?: (agent: unknown, callId: unknown, signal: AbortSignal) => AsyncIterable<{ remainingMs: number }>
}

/** Fold one `watchTimeout` frame into the entry's state.
 *  @returns whether the state changed (the caller then pushes it to the float). */
export function applyQuestionTimeoutFrame(entry: QuestionsEntry, frame: unknown): boolean {
  if (frame === null || typeof frame !== 'object') return false
  const f = frame as { remainingMs?: unknown; held?: unknown }
  const prev = entry.timeout ?? { held: false }
  if (f.held === true) {
    if (prev.held) return false
    entry.timeout = { ...prev, held: true, deadlineAt: undefined }
    return true
  }
  if (typeof f.remainingMs !== 'number' || !Number.isFinite(f.remainingMs)) return false
  const ms = Math.max(0, f.remainingMs)
  entry.timeout = { ...prev, remainingMs: ms, held: false, deadlineAt: Date.now() + ms }
  return true
}

/** Fold one `attachWait` frame (`{ remainingMs }`) into the entry's state.
 *  A timed wait has no state until its first frame arrives (no frame → legacy
 *  float); the state carries `mode: 'timed'` + `canHold: true` so `h` can hold
 *  the claim locally. A held wait ignores late frames — the countdown must
 *  never restart after a hold.
 *  @returns whether the state changed (the caller then pushes it to the float). */
export function applyQuestionAttachFrame(entry: QuestionsEntry, frame: unknown): boolean {
  if (frame === null || typeof frame !== 'object') return false
  const f = frame as { remainingMs?: unknown }
  if (typeof f.remainingMs !== 'number' || !Number.isFinite(f.remainingMs)) return false
  if (entry.timeout?.held === true) return false
  const ms = Math.max(0, f.remainingMs)
  entry.timeout = { mode: 'timed', canHold: true, held: false, remainingMs: ms, deadlineAt: Date.now() + ms }
  return true
}

/** Payload for Lua `show_questions(qs, timeout)` / `questions_set_timeout`.
 *  Absent fields are OMITTED (never null: msgpack null reaches Lua as the
 *  `vim.NIL` userdata). `remainingMs` is recomputed from `deadlineAt` so a
 *  queued entry promoted later starts from the true remainder. `mode` tells
 *  the float whether a 0 countdown must notify the runner (`timed` only). */
export function questionTimeoutPayload(state: QuestionTimeoutState): Record<string, unknown> {
  const payload: Record<string, unknown> = { held: state.held, canHold: state.canHold === true }
  if (state.mode !== undefined) payload['mode'] = state.mode
  if (state.held) return payload
  const left = state.deadlineAt === undefined ? state.remainingMs : Math.max(0, state.deadlineAt - Date.now())
  if (typeof left === 'number') payload['remainingMs'] = left
  return payload
}
