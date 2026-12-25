/** Local git actions for `/changes` (stage / unstage / commit / discard).
 *
 *  Every git call runs on the ACTIVE SESSION's cwd via `git -C <cwd>` with an
 *  argv array (never a shell), a hard timeout and bounded output. `discard`
 *  is destructive: it asks through `app.openPicker` first and does nothing
 *  unless the caller picks the explicit discard row.
 */
import { execFileSync } from 'node:child_process'
import { t, tf } from '../../kernel/i18n.js'
import type { App } from '../../kernel/app.js'

export type ChangesActionVerb = 'stage' | 'unstage' | 'commit' | 'discard'

export interface ParsedChangesAction {
  verb: ChangesActionVerb
  rest: string
}

const ACTION_VERBS: readonly string[] = ['stage', 'unstage', 'commit', 'discard']
const GIT_TIMEOUT_MS = 30_000

/** Parse `/changes <verb> <rest...>`; anything else is the legacy view path. */
export const parseChangesAction = (raw: string): ParsedChangesAction | undefined => {
  const trimmed = raw.trim()
  if (trimmed === '') return undefined
  const match = /^(\S+)(?:\s+([\s\S]*))?$/.exec(trimmed)
  const verb = match?.[1]
  if (verb === undefined || !ACTION_VERBS.includes(verb)) return undefined
  return { verb: verb as ChangesActionVerb, rest: (match?.[2] ?? '').trim() }
}

/** Exact argv for one git invocation rooted at `cwd` (exported for smoke). */
export const changesGitArgv = (cwd: string, args: readonly string[]): string[] => ['-C', cwd, ...args]

export const parsePathArgs = (rest: string): string[] =>
  rest.split(/\s+/).map((p) => p.trim()).filter((p) => p !== '')

export type ChangesActionPlan =
  | { argv: string[]; targets: string[]; message: string }
  | { error: string }

/** Build the git argv for one parsed action; validation errors are notices. */
export const changesActionPlan = (cwd: string, verb: ChangesActionVerb, rest: string): ChangesActionPlan => {
  if (verb === 'commit') {
    const message = rest.trim()
    if (message === '') return { error: t('用法: /changes commit <提交信息>') }
    return { argv: changesGitArgv(cwd, ['commit', '-m', message]), targets: [], message }
  }
  const paths = parsePathArgs(rest)
  if (paths.length === 0) return { error: tf('用法: /changes {0} <路径...>', [verb]) }
  const args = verb === 'stage'
    ? ['add', '--', ...paths]
    : verb === 'unstage'
      ? ['reset', '-q', 'HEAD', '--', ...paths]
      : ['checkout', 'HEAD', '--', ...paths]
  return { argv: changesGitArgv(cwd, args), targets: paths, message: '' }
}

/** First non-empty line of a git error (stderr preferred over the stack). */
export const gitErrorText = (err: unknown): string => {
  const e = err as { stderr?: unknown; stdout?: unknown; message?: string }
  const raw = typeof e?.stderr === 'string' && e.stderr.trim() !== ''
    ? e.stderr
    : typeof e?.stdout === 'string' && e.stdout.trim() !== ''
      ? e.stdout
      : (e?.message ?? String(err))
  const line = raw.trim().split('\n').find((l) => l.trim() !== '') ?? raw.trim()
  return line.trim()
}

const gitOptions = { encoding: 'utf8' as const, timeout: GIT_TIMEOUT_MS, maxBuffer: 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] as ['ignore', 'pipe', 'pipe'] }

export const isGitWorkTree = (cwd: string): boolean => {
  try {
    return execFileSync('git', changesGitArgv(cwd, ['rev-parse', '--is-inside-work-tree']), gitOptions).trim() === 'true'
  } catch {
    return false
  }
}

const confirmDiscard = async (app: App, paths: string[]): Promise<boolean> => {
  const picked = await app.openPicker(t('确认丢弃改动（不可恢复）'), [
    { label: t('✗ 取消（不修改任何文件）'), value: 'cancel' },
    { label: tf('⚠ 丢弃这些文件的改动: {0}', [paths.join(' ')]), value: 'discard' },
  ])
  return picked === 'discard'
}

const notifySuccess = (app: App, verb: ChangesActionVerb, plan: { targets: string[]; message: string }, output: string): void => {
  if (verb === 'stage') { app.notice(tf('已暂存: {0}', [plan.targets.join(' ')])); return }
  if (verb === 'unstage') { app.notice(tf('已取消暂存: {0}', [plan.targets.join(' ')])); return }
  if (verb === 'discard') { app.notice(tf('已丢弃改动: {0}', [plan.targets.join(' ')])); return }
  const first = output.trim().split('\n').find((l) => l.trim() !== '')
  app.notice(tf('已提交: {0}', [first ?? plan.message]))
}

/** Run one `/changes` subcommand on `cwd`. Returns false when `raw` is not a
 *  subcommand (the caller then falls through to the existing view). */
export const runChangesAction = async (app: App, cwd: string, raw: string): Promise<boolean> => {
  const parsed = parseChangesAction(raw)
  if (parsed === undefined) return false
  const plan = changesActionPlan(cwd, parsed.verb, parsed.rest)
  if ('error' in plan) { app.notice(plan.error); return true }
  if (!isGitWorkTree(cwd)) { app.notice(tf('当前目录不是 git 仓库: {0}', [cwd])); return true }
  if (parsed.verb === 'discard' && !(await confirmDiscard(app, plan.targets))) {
    app.notice(t('已取消丢弃（未修改任何文件）'))
    return true
  }
  try {
    const output = execFileSync('git', plan.argv, gitOptions)
    notifySuccess(app, parsed.verb, plan, output)
  } catch (err) {
    app.notice(tf('git {0} 失败: {1}', [parsed.verb, gitErrorText(err)]))
  }
  return true
}
