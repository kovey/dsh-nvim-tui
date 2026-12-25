/** dsh_tui command: /account — DeepSeek account status, balance and browser
 *  login/logout. The base composition mounts dsh-deepseek-account, and the TUI
 *  bundle mounts dsh-host-webserver so the official OAuth callback route can
 *  answer on the loopback origin returned by webServer.getOrigin(). */
import { execFile } from 'node:child_process'
import { t, tf, locale } from '../../kernel/i18n.js'
import { BUILD_VERSION } from '../../kernel/app.js'
import { initializeAccountDefaultModel, type DefaultModelInitResult } from './account-default-model.js'
import type { AccountBalanceLike, AccountClientMetadata, AccountProfileLike, AccountService, AccountViewLike } from '../../kernel/types.js'
import type { App } from '../../kernel/app.js'

export { initializeAccountDefaultModel }

/** Injectable seams for tests: opener, clock, and poll timing. */
export interface AccountCommandDeps {
  openExternal?: (url: string) => boolean
  now?: () => number
  sleep?: (ms: number) => Promise<void>
  pollIntervalMs?: number
  loginTimeoutMs?: number
}

/** Open one browser URL without waiting for it. Returns false when the platform
 *  has no opener; the caller then prints the URL instead of pretending. */
export const openExternal = (url: string): boolean => {
  const argv = process.platform === 'darwin'
    ? ['open', url]
    : process.platform === 'win32'
      ? ['cmd', '/c', 'start', '', url]
      : ['xdg-open', url]
  try {
    const child = execFile(argv[0] as string, argv.slice(1), { timeout: 5000 }, () => {})
    child.unref()
    return true
  } catch {
    return false
  }
}

const clientMeta = (): AccountClientMetadata => ({
  version: BUILD_VERSION,
  locale: locale(),
  timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60,
})

const statusText = (view: AccountViewLike | undefined): string => {
  if (view === undefined) return t('未知')
  if (view.status === 'credential-stored') return t('已登录（凭证已存储）')
  if (view.status === 'signed-out') return t('未登录')
  return String(view.status ?? t('未知'))
}

const wallets = (w: AccountBalanceLike | null): string[] => {
  if (w === null || w.status !== 'ready') return []
  const rows: string[] = []
  for (const wallet of [...(w.value ?? []), ...(w.bonusWallets ?? [])]) {
    if (wallet.balance === undefined) continue
    rows.push(`${wallet.currency ?? ''} ${wallet.balance}`.trim())
  }
  return rows
}

const profileText = (p: AccountProfileLike | null): string => {
  if (p === null || p.status !== 'ready') return ''
  const v = p.value ?? {}
  return [v.name, v.contact].filter((x): x is string => typeof x === 'string' && x !== '').join(' · ')
}

const SIGN_IN_TIMEOUT_MS = 180_000
const SIGN_IN_POLL_MS = 1000

type SignInOutcome =
  | { phase: 'succeeded' }
  | { phase: 'failed' | 'cancelled' | 'expired'; detail: string }
  | { phase: 'timeout' }

const callbackOrigin = (app: App): string | undefined => {
  const webServer = app.svc('webServer')
  if (typeof webServer?.getOrigin !== 'function') {
    app.notice(t('浏览器登录需要宿主装配 webServer（@deepseek-ai/dsh-host-webserver）；当前组合没有该服务，无法接收 OAuth 回调'))
    return undefined
  }
  try {
    const origin = webServer.getOrigin()
    if (typeof origin === 'string' && origin !== '') return origin
  } catch (err) {
    app.notice(tf('无法读取 webServer 回调地址: {0}', [(err as Error).message]))
    return undefined
  }
  app.notice(t('webServer 没有返回合法的回调地址'))
  return undefined
}

const waitForSignIn = async (svc: AccountService, deps: AccountCommandDeps): Promise<SignInOutcome> => {
  const now = deps.now ?? Date.now
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)))
  const deadline = now() + (deps.loginTimeoutMs ?? SIGN_IN_TIMEOUT_MS)
  const pollMs = deps.pollIntervalMs ?? SIGN_IN_POLL_MS
  while (now() < deadline) {
    const state = await svc.getState?.()
    const phase = state?.attempt?.phase ?? ''
    if (phase === 'succeeded') return { phase: 'succeeded' }
    if (phase === 'failed' || phase === 'cancelled' || phase === 'expired') {
      return { phase, detail: state?.attempt?.errorCode ?? phase }
    }
    await sleep(pollMs)
  }
  return { phase: 'timeout' }
}

const noticeSignInOutcome = (app: App, outcome: SignInOutcome): boolean => {
  if (outcome.phase === 'succeeded') {
    app.notice(t('登录成功'))
    return true
  }
  if (outcome.phase === 'timeout') {
    app.notice(t('登录超时（可在浏览器完成后重试 /account）'))
    return false
  }
  app.notice(tf('登录未完成（{0}）: {1}', [outcome.phase, outcome.detail]))
  return false
}

const defaultModelNotice = (result: DefaultModelInitResult): string => {
  if (result.status === 'switched') return tf('默认模型已切换为 deepseek-account/{0}', [result.model ?? ''])
  if (result.status === 'retained-provider-key') return t('检测到已配置的第三方 API Key，保留当前默认模型')
  if (result.status === 'retained-saved') return tf('保留已保存的账号默认模型 deepseek-account/{0}', [result.model ?? ''])
  if (result.status === 'no-models') return t('deepseek-account 暂无可用模型，保留当前默认模型')
  if (result.status === 'credentials-unavailable') return t('settings/credentials 服务未装配，保留当前默认模型')
  return t('默认模型初始化失败，保留当前默认模型')
}

const runBrowserLogin = async (
  app: App,
  svc: AccountService,
  client: AccountClientMetadata,
  deps: AccountCommandDeps,
): Promise<void> => {
  if (typeof svc.startSignIn !== 'function') {
    app.notice(t('该宿主不支持浏览器登录'))
    return
  }
  const origin = callbackOrigin(app)
  if (origin === undefined) return
  const view = await svc.startSignIn(client, origin, 'web')
  const url = view.attempt?.authorizeUrl ?? ''
  if (url === '') {
    app.notice(t('宿主没有返回登录地址'))
    return
  }
  const opened = (deps.openExternal ?? openExternal)(url)
  app.notice(opened ? tf('已在浏览器打开登录页，等待授权…（{0}）', [url]) : tf('请手动打开登录页: {0}', [url]))
  app.notice(tf('SSH loopback 提示：OAuth 回调监听在 {0}；若浏览器不在本机，请先转发该 loopback 端口（如 ssh -L <本地端口>:127.0.0.1:<回调端口>）', [origin]))
  const outcome = await waitForSignIn(svc, deps)
  if (!noticeSignInOutcome(app, outcome)) return
  const result = await initializeAccountDefaultModel(app)
  app.notice(defaultModelNotice(result))
}

const runLogout = async (app: App, svc: AccountService, client: AccountClientMetadata): Promise<void> => {
  if (typeof svc.signOut !== 'function') {
    app.notice(t('该宿主不支持 signOut'))
    return
  }
  const yes = await app.openPicker(t('退出账号'), [
    { label: t('确认退出（保留 API Key）'), value: 'yes' },
    { label: t('取消'), value: 'no' },
  ])
  if (yes !== 'yes') return
  const view = await svc.signOut(client)
  app.notice(tf('已退出账号（{0}）', [statusText(view)]))
}

export const accountCommand = async (app: App, a: string | undefined, deps: AccountCommandDeps = {}) => {
  const svc = app.svc('deepseekAccount')
  if (svc === undefined || typeof svc.getState !== 'function') {
    app.notice(t('account 服务未装配（dsh-base 的 deepseek-account 行未挂载）'))
    return
  }
  const arg = (a ?? '').trim().toLowerCase()
  const client = clientMeta()
  try {
    if (arg === 'logout') {
      await runLogout(app, svc, client)
      return
    }
    if (arg === 'login') {
      await runBrowserLogin(app, svc, client, deps)
      return
    }
    const state = await svc.getState()
    const lines = [tf('账号状态: {0}', [statusText(state)])]
    if (state.status === 'credential-stored') {
      const [profile, balance] = await Promise.all([
        svc.getProfile?.(client).catch(() => null) ?? Promise.resolve(null),
        svc.getBalance?.(client).catch(() => null) ?? Promise.resolve(null),
      ])
      const who = profileText(profile)
      if (who !== '') lines.push(tf('账号: {0}', [who]))
      const ws = wallets(balance)
      if (ws.length > 0) lines.push(tf('余额: {0}', [ws.join(' · ')]))
      else if (balance !== null) lines.push(t('余额: 查询失败或没有钱包信息'))
    }
    const links = state.links ?? {}
    if (typeof links.usageUrl === 'string' && links.usageUrl !== '') lines.push(tf('用量: {0}', [links.usageUrl]))
    if (typeof links.topUpUrl === 'string' && links.topUpUrl !== '') lines.push(tf('充值: {0}', [links.topUpUrl]))
    lines.push('', t('命令: /account login · /account logout · /account usage · /account topup'))
    await app.luaCall('require("dsh_tui").show_lines_float(...)', [t('账号'), lines]).catch(() => {})
    const open = deps.openExternal ?? openExternal
    if (arg === 'usage' && typeof links.usageUrl === 'string' && links.usageUrl !== '') {
      if (!open(links.usageUrl)) app.notice(tf('请手动打开: {0}', [links.usageUrl]))
    } else if (arg === 'topup' && typeof links.topUpUrl === 'string' && links.topUpUrl !== '') {
      if (!open(links.topUpUrl)) app.notice(tf('请手动打开: {0}', [links.topUpUrl]))
    }
  } catch (err) {
    app.notice(tf('账号操作失败: {0}', [(err as Error).message]))
  }
}

export function installAccountCommand(app: App): void {
  app.registerCommands([{
    name: '/account',
    desc: t('DeepSeek 账号状态 / 余额 / 浏览器登录'),
    usage: t('[login|logout|usage|topup]'),
    group: t('系统'),
    args: [{ kind: 'oneof', values: ['login', 'logout', 'usage', 'topup'], hint: t('不填则显示账号状态与余额') }],
    fn: (a?: string) => accountCommand(app, a),
  }])
}
