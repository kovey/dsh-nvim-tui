/** dsh_tui command: /worktree — Git worktree create/list/enter/exit/restore/diff.
 *
 *  The host owns branch/checkout creation and changes the calling session's
 *  working directory; the TUI never shells out to git for creation. Removal is
 *  not exposed by the host (archive cleanup owns it), so this command does not
 *  promise a delete operation. `enter`/`exit`/`--fetch` are rc.1+ incremental
 *  faces: an older host without them gets an explicit notice, never a crash.
 */
import { execFileSync } from 'node:child_process'
import { t, tf } from '../../kernel/i18n.js'
import { projectionValue } from '../../kernel/app.js'
import type { App } from '../../kernel/app.js'
import type { WorktreeCreation, WorktreeService } from '../../kernel/agent-extra-types.js'

type Rec = NonNullable<ReturnType<App['slices']['sessions']['live']['get']>>

const NAME_RE = /^[a-z0-9][a-z0-9-]*$/

const serviceOf = (app: App): WorktreeService | undefined =>
  (app.svc as unknown as (name: string) => WorktreeService | undefined)('worktrees')

const rowsOf = (app: App, rec: Rec): WorktreeCreation[] => {
  const value = projectionValue(app, rec.handle.agent.session, 'worktree')
  if (!Array.isArray(value)) return []
  return value.filter((v): v is WorktreeCreation =>
    typeof v === 'object' && v !== null &&
    typeof (v as WorktreeCreation).worktree?.path === 'string' &&
    typeof (v as WorktreeCreation).worktree?.branch === 'string')
}

const showList = async (app: App, rows: WorktreeCreation[]): Promise<void> => {
  if (rows.length === 0) { app.notice(t('本会话没有创建过 worktree')); return }
  // show_lines_float forwards each entry straight to nvim_buf_set_lines, which
  // rejects an entry containing "\n" ("'replacement string' item contains
  // newlines") — a two-line entry made the whole float fail to open in real
  // nvim (the fake smoke never executes Lua, so it only saw the joined
  // string). Emit the detail row as its own entry.
  const lines = [t('Worktree'), '']
  for (const row of rows) {
    const w = row.worktree
    lines.push(`${row.owned ? '●' : '○'} ${w.branch}  ${w.path}`)
    lines.push(`  base ${w.baseCommit.slice(0, 12)} · ${w.repositoryRoot}`)
  }
  await app.luaCall('require("dsh_tui").show_lines_float(...)', [t('Worktree'), lines]).catch((err: unknown) => {
    app.notice(tf('Worktree 浮窗打开失败: {0}', [(err as Error).message]))
  })
}

const choose = async (app: App, rows: WorktreeCreation[], title: string): Promise<WorktreeCreation | undefined> => {
  const picked = await app.openPicker(title, rows.map((r) => ({
    label: `${r.worktree.branch} · ${r.worktree.path}`,
    value: r.worktree.path,
  })))
  return picked === null ? undefined : rows.find((r) => r.worktree.path === picked)
}

const targetOf = async (app: App, rows: WorktreeCreation[], tail: string, title: string): Promise<WorktreeCreation | undefined> =>
  rows.find((r) => r.worktree.path === tail) ?? (tail === '' ? await choose(app, rows, title) : undefined)

/** Parsed `new` arguments: `--fetch` may appear anywhere after `new`. */
export type ParsedWorktreeCreate =
  | { ok: true; name?: string; from?: string; fetch: boolean }
  | { ok: false; error: string }

export const parseWorktreeCreateArgs = (rest: string[]): ParsedWorktreeCreate => {
  const unknown = rest.find((tok) => tok.startsWith('--') && tok !== '--fetch')
  if (unknown !== undefined) return { ok: false, error: tf('未知选项: {0}', [unknown]) }
  const fetch = rest.includes('--fetch')
  const [name, from] = rest.filter((tok) => tok !== '--fetch')
  if (fetch && from === undefined) {
    return { ok: false, error: t('--fetch 需要指定起点（refs/remotes/<remote>/<branch>）') }
  }
  return {
    ok: true,
    ...(name === undefined ? {} : { name }),
    ...(from === undefined ? {} : { from }),
    fetch,
  }
}

const validateName = (app: App, name: string): boolean => {
  if (!NAME_RE.test(name)) {
    app.notice(t('worktree 名称只能是小写字母/数字/连字符，且以字母开头'))
    return false
  }
  return true
}

const createAction = async (app: App, rec: Rec, svc: WorktreeService, rest: string[]): Promise<void> => {
  const parsed = parseWorktreeCreateArgs(rest)
  if (!parsed.ok) { app.notice(parsed.error); return }
  if (parsed.name !== undefined && !validateName(app, parsed.name)) return
  const request = {
    ...(parsed.name === undefined ? {} : { name: parsed.name }),
    ...(parsed.from === undefined ? {} : { from: parsed.from }),
    ...(parsed.fetch ? { fetch: true } : {}),
  }
  const created = await svc.create(rec.handle.agent, request, AbortSignal.timeout(300_000))
  app.notice(tf('已创建并进入 worktree {0}（{1}）', [created.branch, created.path]))
}

const enterAction = async (app: App, rec: Rec, svc: WorktreeService, tail: string): Promise<void> => {
  const name = tail.trim()
  if (name === '') { app.notice(t('用法: /worktree enter <名称>')); return }
  if (!validateName(app, name)) return
  if (typeof svc.enter !== 'function') {
    app.notice(t('当前宿主不支持 worktree enter（需要 rc.1+ dsh-experimental-worktree）'))
    return
  }
  const entered = await svc.enter(rec.handle.agent, { name }, AbortSignal.timeout(300_000))
  app.notice(tf('已进入 worktree {0}（{1}）', [entered.branch ?? name, entered.path]))
}

const exitAction = async (app: App, rec: Rec, svc: WorktreeService): Promise<void> => {
  if (typeof svc.exit !== 'function') {
    app.notice(t('当前宿主不支持 worktree exit（需要 rc.1+ dsh-experimental-worktree）'))
    return
  }
  const left = await svc.exit(rec.handle.agent, AbortSignal.timeout(300_000))
  app.notice(tf('已退出 worktree {0}（回到 {1}）', [left.branch ?? left.path, left.repositoryRoot]))
}

const restoreAction = async (app: App, rec: Rec, svc: WorktreeService, tail: string): Promise<void> => {
  const rows = rowsOf(app, rec).filter((r) => r.owned)
  if (rows.length === 0) { app.notice(t('没有可恢复的 worktree（本会话未创建过 checkout）')); return }
  const target = await targetOf(app, rows, tail, t('恢复 worktree'))
  if (target === undefined) { app.notice(t('找不到该 worktree 记录')); return }
  const restored = await svc.restore(rec.handle.agent, target.worktree, AbortSignal.timeout(300_000))
  app.notice(tf('已恢复 worktree {0}{1}', [restored.path, restored.branchRecreated ? t('（分支已重新创建）') : '']))
}

/** Review command for one checkout: `--stat` diff of the working tree against
 *  the recorded base commit. Exported so the smoke suite can assert the exact
 *  argv without shelling out to git. */
export const worktreeDiffArgv = (path: string, baseCommit: string): string[] =>
  ['-C', path, 'diff', '--stat', baseCommit]

/** Float body for one `git diff --stat` output (empty → explicit placeholder). */
export const worktreeDiffLines = (stat: string): string[] => {
  const trimmed = stat.trim()
  return trimmed === '' ? [t('（相对 base 没有差异）')] : ['```diff', ...trimmed.split('\n'), '```']
}

const diffAction = async (app: App, rec: Rec, tail: string): Promise<void> => {
  const rows = rowsOf(app, rec).filter((r) => r.owned)
  const target = await targetOf(app, rows, tail, t('审阅 worktree'))
  if (target === undefined) { app.notice(t('找不到该 worktree 记录')); return }
  try {
    const stat = execFileSync('git', worktreeDiffArgv(target.worktree.path, target.worktree.baseCommit), {
      encoding: 'utf8', timeout: 30_000, maxBuffer: 1024 * 1024,
    })
    const lines = worktreeDiffLines(stat)
    await app.luaCall('require("dsh_tui").show_lines_float(...)', [tf('Worktree diff: {0}', [target.worktree.branch]), lines])
  } catch (err) {
    app.notice(tf('Worktree diff 失败: {0}', [(err as Error).message]))
  }
}

const runWorktreeVerb = async (app: App, rec: Rec, svc: WorktreeService, verb: string, rest: string[]): Promise<void> => {
  const tail = rest.join(' ').trim()
  if (verb === 'list') await showList(app, rowsOf(app, rec))
  else if (verb === 'new') await createAction(app, rec, svc, rest)
  else if (verb === 'enter') await enterAction(app, rec, svc, tail)
  else if (verb === 'exit') await exitAction(app, rec, svc)
  else if (verb === 'restore') await restoreAction(app, rec, svc, tail)
  else if (verb === 'diff') await diffAction(app, rec, tail)
  else app.notice(t('用法: /worktree [new [名称] [起点] [--fetch] | list | enter <名称> | exit | restore [路径] | diff [路径]]'))
}

export const worktreeCommand = async (app: App, a?: string): Promise<void> => {
  const rec = app.slices.sessions.activeId === null ? undefined : app.slices.sessions.live.get(app.slices.sessions.activeId)
  if (!rec) { app.notice(t('无活跃会话')); return }
  const svc = serviceOf(app)
  if (svc === undefined) {
    app.notice(t('当前宿主未装配 worktrees（需要 dsh 0.2.2-rc.2 的 experimental worktree）'))
    return
  }
  const [verb = 'list', ...rest] = (a ?? '').trim() === '' ? [] : (a ?? '').trim().split(/\s+/)
  try {
    await runWorktreeVerb(app, rec, svc, verb, rest)
  } catch (err) {
    app.notice(tf('worktree 操作失败: {0}', [(err as Error).message]))
  }
}

export function installWorktreeCommand(app: App): void {
  app.registerCommands([{
    name: '/worktree',
    desc: t('Git worktree 创建/列出/进入/退出/恢复/diff（rc.1+）'),
    usage: t('[new [名称] [起点] [--fetch] | list | enter <名称> | exit | restore [路径] | diff [路径]]'),
    group: t('会话'),
    args: [{ kind: 'oneof', values: ['new', 'list', 'enter', 'exit', 'restore', 'diff'] }],
    fn: (a?: string) => worktreeCommand(app, a),
  }])
}
