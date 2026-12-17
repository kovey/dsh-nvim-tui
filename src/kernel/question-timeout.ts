/**
 * rc.3 `user-questions` blocking timeout surface — the shape shared by the
 * host-event handler + question queue ops (src/commands/questions-timeout.ts)
 * and the nvim float (`show_questions` / `questions_set_timeout` /
 * `questions_close_silent`).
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
  /** Aborts the `watchTimeout` stream on answer / cancel / abort / teardown. */
  watchAbort?: AbortController | undefined
}

/** What the question float currently shows for one timed request. */
export interface QuestionTimeoutState {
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

/** `dsh-user-questions` service surface the TUI consumes (rc.3+). Both
 *  methods are optional: rc.1/rc.2 hosts expose no timeout surface at all. */
export interface UserQuestionsService {
  watchTimeout?: (agent: unknown, id: unknown, signal: AbortSignal) => AsyncIterable<QuestionTimeoutFrame>
  holdTimeout?: (agent: unknown, id: unknown) => boolean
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

/** Payload for Lua `show_questions(qs, timeout)` / `questions_set_timeout`.
 *  Absent fields are OMITTED (never null: msgpack null reaches Lua as the
 *  `vim.NIL` userdata). `remainingMs` is recomputed from `deadlineAt` so a
 *  queued entry promoted later starts from the true remainder. */
export function questionTimeoutPayload(state: QuestionTimeoutState): Record<string, unknown> {
  const payload: Record<string, unknown> = { held: state.held, canHold: state.canHold === true }
  if (state.held) return payload
  const left = state.deadlineAt === undefined ? state.remainingMs : Math.max(0, state.deadlineAt - Date.now())
  if (typeof left === 'number') payload['remainingMs'] = left
  return payload
}
