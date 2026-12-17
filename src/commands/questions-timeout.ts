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
import type { App, AppSlices, WritableSlice } from '../kernel/app.js'
import type { QuestionsEntry, UserQuestionsService } from '../kernel/question-timeout.js'
import { applyQuestionTimeoutFrame, questionTimeoutPayload } from '../kernel/question-timeout.js'

/** The `user-questions/request` fields the timeout path reads. */
interface QuestionsRequest {
  questions?: unknown[]
  signal?: AbortSignal
  agent?: unknown
  timeout?: { id?: unknown } | null
}

/** One watcher target: the entry it feeds and the host handle it observes. */
interface WatchTarget {
  app: App
  entry: QuestionsEntry
  svc: UserQuestionsService
  agent: unknown
  id: string
}

/** Writable view of the agent slice the question queue ops own. */
type AgentSlice = WritableSlice<AppSlices['agent']>

/** Push the entry's timeout state to the float — ONLY while it is the head
 *  (a queued entry's state is handed over by `show_questions` on promotion). */
const pushTimeout = (app: App, entry: QuestionsEntry): void => {
  if (app.slices.runtime.disposed) return
  if (app.slices.agent.questionsResolve?.entry !== entry) return
  const state = entry.timeout
  if (state === undefined) return
  void app.luaCall('require("dsh_tui").questions_set_timeout(...)', [questionTimeoutPayload(state)])
    .catch(() => { /* the float may be closed already: countdown UI is cosmetic */ })
}

/** Consume the `watchTimeout` stream: each frame updates entry.timeout and,
 *  while the entry is the head, the float. Stream errors degrade to "no
 *  countdown" — a host-side refusal must never crash the turn. */
const drainWatcher = async (app: App, entry: QuestionsEntry, stream: AsyncIterable<unknown>, signal: AbortSignal): Promise<void> => {
  try {
    for await (const frame of stream) {
      if (signal.aborted) return
      if (!applyQuestionTimeoutFrame(entry, frame)) continue
      pushTimeout(app, entry)
    }
  } catch {
    // aborted / host error: the legacy float simply has no countdown.
  }
}

/** Start observing the host deadline for one timed request.
 *  @returns whether a stream actually opened (no stream → no timeout UI). */
const startWatcher = (target: WatchTarget): boolean => {
  const { app, entry, svc, agent, id } = target
  const abort = new AbortController()
  let stream: unknown
  try {
    stream = svc.watchTimeout?.(agent, id, abort.signal)
  } catch {
    return false
  }
  const iterable = stream as Partial<AsyncIterable<unknown>> | undefined
  if (iterable === undefined || iterable === null || typeof iterable[Symbol.asyncIterator] !== 'function') return false
  entry.watchAbort = abort
  void drainWatcher(app, entry, iterable as AsyncIterable<unknown>, abort.signal)
  return true
}

/** The `h` key body: hold the host deadline. A `false` answer from the host
 *  must NOT flip the float to "held" (TC-009). */
const makeHold = (target: WatchTarget): (() => boolean) => (): boolean => {
  const { app, entry, svc, agent, id } = target
  if (entry.cancelled === true || entry.timeout?.held === true) return false
  let held = false
  try {
    held = svc.holdTimeout?.(agent, id) === true
  } catch {
    held = false
  }
  if (!held) return false
  entry.timeout = { ...(entry.timeout ?? { held: false }), held: true, deadlineAt: undefined }
  pushTimeout(app, entry)
  return true
}

/** Wire timeout state / hold callback / watcher for a request carrying
 *  `timeout.id`. Nothing observable (no service, no `watchTimeout`, no agent,
 *  or a stream that never opened) → `entry.timeout` stays ABSENT, so the
 *  float renders the pre-rc.3 rows with NO countdown, NO `[h]` hint and NO
 *  `h` key: a hint the runner cannot honour is worse than no hint. */
const attachTimeout = (app: App, entry: QuestionsEntry, req: QuestionsRequest, id: string): void => {
  const svc = app.svc('userQuestions')
  if (typeof svc?.watchTimeout !== 'function' || req.agent === undefined) return
  const target: WatchTarget = { app, entry, svc, agent: req.agent, id }
  if (!startWatcher(target)) return
  const canHold = typeof svc.holdTimeout === 'function'
  entry.timeout = { held: false, canHold }
  if (canHold) entry.hold = makeHold(target)
}

/** `user-questions/request` waterfall claim (queue-aware: head/tail split
 *  lives in the agent slice ops). Answered / cancelled / aborted settles all
 *  stop the watcher through the entry's resolve/reject wrappers. */
export function handleQuestionsRequest(app: App, request: unknown, next: unknown): unknown {
  const req = request as QuestionsRequest
  const proceed = next as () => unknown
  if (app.slices.runtime.disposed) return proceed()
  return new Promise((resolve, reject) => {
    const signal = req.signal
    const onAbort = (): void => app.slices.agent.abortQuestions(entry)
    const detach = (): void => { try { signal?.removeEventListener('abort', onAbort) } catch { /* already detached */ } }
    const entry: QuestionsEntry = {
      questions: req.questions ?? [],
      resolve: (value: unknown) => { settle(); resolve(value) },
      reject: (err: unknown) => { settle(); reject(err) },
    }
    const settle = (): void => {
      detach()
      try { entry.watchAbort?.abort() } catch { /* already aborted */ }
      entry.watchAbort = undefined
    }
    const id = typeof req.timeout?.id === 'string' && req.timeout.id !== '' ? req.timeout.id : undefined
    if (id !== undefined) attachTimeout(app, entry, req, id)
    signal?.addEventListener('abort', onAbort, { once: true })
    app.slices.agent.enqueueQuestions(entry)
  })
}

/** `dsh-questions-hold` notification (`h` on the question float): invoke the
 *  head entry's hold callback; returns whether the host actually held. */
export function holdQuestionsTimeout(app: App): boolean {
  const entry = app.slices.agent.questionsResolve?.entry
  if (entry === undefined || entry.cancelled === true || entry.hold === undefined) return false
  return entry.hold()
}

/** Close the visible questions float WITHOUT emitting dsh-questions-answered /
 *  dsh-questions-cancelled: either notify settles whichever entry the runner
 *  holds as head. Without this a programmatically aborted request left the
 *  float frozen at `0:00` until Esc — and `show_questions` for a promoted
 *  next head used to send the replace-cancel to THAT new head. */
const closeQuestionsFloat = (app: App): void => {
  void app.luaCall('require("dsh_tui").questions_close_silent()').catch(() => {})
}

/** Open the head's questions float (with the rc.3 timeout payload when the
 *  entry has timeout state). A float that fails to open rejects the head so
 *  the turn cannot hang. */
const showQuestionsFloat = (app: App, A: AgentSlice, e: QuestionsEntry): void => {
  if (app.slices.runtime.disposed) return
  const args = e.timeout === undefined ? [e.questions] : [e.questions, questionTimeoutPayload(e.timeout)]
  void app.luaCall('require("dsh_tui").show_questions(...)', args).catch(() => {
    if (A.questionsResolve?.resolve === e.resolve) {
      A.questionsResolve = null
      e.reject(new Error('no UI'))
      advanceQuestions(app, A)
    }
  })
}

/** Promote the next non-cancelled queued entry to the head (no-op when empty). */
const advanceQuestions = (app: App, A: AgentSlice): void => {
  while (A.questionsQueue.length > 0) {
    const next = A.questionsQueue.shift()!
    if (next.cancelled === true) continue
    A.questionsResolve = { resolve: next.resolve, reject: next.reject, entry: next }
    showQuestionsFloat(app, A, next)
    return
  }
}

/** The questions queue ops (agent slice): the head float plus the FIFO queue
 *  concurrent parent/subagent requests share. Owns the questions head/queue
 *  state (registered in scripts/check-arch.mjs STATE_OWNERS for `agent`).
 *  `abortQuestions` is the programmatic settle (rc.3 deadline expiry / caller
 *  `signal` abort): only a HEAD abort owns the float — it is closed silently
 *  BEFORE the queue advances; a queued entry never had one. Answers / cancels
 *  are closed by the Lua float itself (no silent close needed). */
export function installQuestionsQueue(app: App): void {
  const A = app.slices.agent as AgentSlice
  A.setQuestions = (r) => { A.questionsResolve = r }
  A.settleQuestions = (answers) => {
    const r = A.questionsResolve
    A.questionsResolve = null
    r?.resolve({ answers })
    advanceQuestions(app, A)
  }
  A.rejectQuestions = (reason = 'UI torn down') => {
    const r = A.questionsResolve
    A.questionsResolve = null
    r?.reject(new Error(reason))
    advanceQuestions(app, A)
  }
  A.enqueueQuestions = (e) => {
    if (A.questionsResolve === null && A.questionsQueue.length === 0) {
      A.questionsResolve = { resolve: e.resolve, reject: e.reject, entry: e }
      showQuestionsFloat(app, A, e)
    } else {
      A.questionsQueue.push(e)
    }
  }
  A.abortQuestions = (e) => {
    e.cancelled = true
    e.reject(new Error('cancelled by caller'))
    if (A.questionsResolve?.resolve === e.resolve) {
      closeQuestionsFloat(app)
      A.questionsResolve = null
      advanceQuestions(app, A)
    }
  }
  A.drainQuestions = () => {
    A.questionsResolve?.reject(new Error('UI torn down'))
    A.questionsResolve = null
    for (const e of A.questionsQueue) e.reject(new Error('UI torn down'))
    A.questionsQueue.length = 0
  }
}
