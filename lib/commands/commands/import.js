/** dsh_tui command: /import — import external chat history.
 *
 *  `/import deepseek` uses the host's rc.3 `deepseekChatImport` service through
 *  the in-process Connection Fetch handler (`connection.createSharedFetchHandler
 *  ('/api')` + `browserPeer`): POST /api/deepseek-chat-import/account streams
 *  NDJSON export/download/progress/outcome lines. A host without either service
 *  gets an explicit notice; results are never faked.
 */
import { t, tf, locale } from '../../kernel/i18n.js';
import { BUILD_VERSION, activeSessionCwd } from '../../kernel/app.js';
import { createImportProgressState, formatDeepseekImportLine, readNdjsonStream, shouldReportImportLine, } from './import-format.js';
const DEFAULT_IMPORT_TIMEOUT_MS = 35 * 60_000;
const svcOf = (app, name) => app.svc(name);
const errorMessage = (err) => (err instanceof Error ? err.message : String(err));
const clientMeta = () => ({
    version: BUILD_VERSION,
    locale: locale(),
    timezoneOffsetSeconds: -new Date().getTimezoneOffset() * 60,
});
const hostOrigin = (app) => {
    try {
        const origin = svcOf(app, 'webServer')?.getOrigin?.();
        if (typeof origin === 'string' && origin !== '')
            return origin;
    }
    catch { /* fall back: the in-process handler routes by pathname */ }
    return 'http://127.0.0.1';
};
const awaitWithSignal = (promise, signal) => new Promise((resolve, reject) => {
    const abort = () => { reject(signal.reason ?? new DOMException('Aborted', 'AbortError')); };
    if (signal.aborted) {
        abort();
        return;
    }
    signal.addEventListener('abort', abort, { once: true });
    promise.then((value) => { signal.removeEventListener('abort', abort); resolve(value); }, (error) => { signal.removeEventListener('abort', abort); reject(error); });
});
/** Pick the target workspace: current workspace (session membership or cwd)
 *  is marked and highlighted; the full registry list is always offered. */
export const pickImportWorkspace = async (app, workspaces) => {
    const activeId = app.slices.sessions.activeId;
    const cwd = activeSessionCwd(app);
    const rows = workspaces.map((w) => {
        const current = (activeId !== null && w.sessionIds.includes(activeId)) || w.path === cwd;
        return {
            label: `📁 ${w.title} · ${w.path}${current ? t('（当前）') : ''}`,
            value: w.id,
            ...(current ? { active: true } : {}),
        };
    });
    const picked = await app.openPicker(t('选择 DeepSeek 导入目标工作区'), rows);
    if (picked === null)
        return undefined;
    return workspaces.find((w) => w.id === picked);
};
const validateServices = (app) => {
    if (svcOf(app, 'deepseekChatImport') === undefined) {
        app.notice(t('DeepSeek 导入需要宿主装配 deepseekChatImport 服务（@deepseek-ai/dsh-deepseek-chat-import 行未挂载）'));
        return undefined;
    }
    const connection = svcOf(app, 'connection');
    if (connection === undefined || typeof connection.createSharedFetchHandler !== 'function' ||
        connection.browserPeer === undefined) {
        app.notice(t('DeepSeek 导入需要宿主装配 connection 服务（@deepseek-ai/dsh-client-connection 行未挂载）'));
        return undefined;
    }
    const workspace = svcOf(app, 'workspaceRegistry');
    if (workspace === undefined || typeof workspace.list !== 'function') {
        app.notice(t('workspaceRegistry 服务未装配（profile 加入 dsh-workspace 后可用）'));
        return undefined;
    }
    return { connection, workspace };
};
const refreshSessions = async (app) => {
    try {
        if (typeof app.slices.sessions.refreshHistory === 'function')
            await app.slices.sessions.refreshHistory();
    }
    catch (err) {
        app.notice(tf('刷新 /sessions 失败: {0}', [errorMessage(err)]));
    }
};
const consumeImportResponse = async (response, signal, onLine) => {
    if (!response.ok) {
        const detail = await awaitWithSignal(response.text().catch(() => ''), signal).catch(() => '');
        throw new Error(`HTTP ${String(response.status)}${detail === '' ? '' : ` · ${detail.slice(0, 200)}`}`);
    }
    if (response.body === null)
        throw new Error(t('导入响应没有内容'));
    const stream = response.body;
    await awaitWithSignal(readNdjsonStream(stream, onLine, signal), signal);
};
const performImport = async (app, connection, workspace, deps) => {
    const timeoutMs = deps.timeoutMs ?? DEFAULT_IMPORT_TIMEOUT_MS;
    const signal = AbortSignal.timeout(timeoutMs);
    const handler = connection.createSharedFetchHandler?.('/api');
    if (handler === undefined || typeof handler.fetch !== 'function') {
        app.notice(t('connection 服务未提供 /api Fetch handler（宿主版本过旧）'));
        return;
    }
    const request = new Request(new URL('/api/deepseek-chat-import/account', hostOrigin(app)), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ workspaceId: workspace.id, client: clientMeta() }),
        signal,
    });
    app.notice(tf('开始从 DeepSeek 账号导入会话到工作区「{0}」（{1}）…', [workspace.title, workspace.path]));
    const progress = createImportProgressState();
    let outcome;
    try {
        const response = await awaitWithSignal(handler.fetch(request, connection.browserPeer), signal);
        await consumeImportResponse(response, signal, (line) => {
            if (line.type === 'outcome')
                outcome = line.outcome;
            if (shouldReportImportLine(line, progress))
                app.notice(formatDeepseekImportLine(line));
        });
        if (signal.aborted)
            throw signal.reason;
        if (outcome === undefined)
            app.notice(t('DeepSeek 导入响应不完整（没有 outcome 结果行）'));
    }
    catch (err) {
        if (signal.aborted)
            app.notice(tf('DeepSeek 导入超时或已取消（{0} ms）', [timeoutMs]));
        else
            app.notice(tf('DeepSeek 导入失败: {0}', [errorMessage(err)]));
    }
    finally {
        await refreshSessions(app);
    }
};
export const importCommand = async (app, a, deps = {}) => {
    const arg = (a ?? '').trim().toLowerCase();
    if (arg !== 'deepseek') {
        app.notice(t('用法: /import deepseek（从已登录的 DeepSeek 账号导出并导入会话）'));
        return;
    }
    const services = validateServices(app);
    if (services === undefined)
        return;
    let workspaces;
    try {
        workspaces = services.workspace.list();
    }
    catch (err) {
        app.notice(tf('读取工作区失败: {0}', [errorMessage(err)]));
        return;
    }
    if (workspaces.length === 0) {
        app.notice(t('没有可用工作区（先 /workspace add <目录>）'));
        return;
    }
    const target = await pickImportWorkspace(app, workspaces);
    if (target === undefined) {
        app.notice(t('已取消 DeepSeek 导入'));
        return;
    }
    await performImport(app, services.connection, target, deps);
};
export function installImportCommand(app) {
    app.registerCommands([{
            name: '/import',
            desc: t('导入外部会话（DeepSeek 账号导出导入）'),
            usage: t('deepseek'),
            group: t('会话'),
            args: [{ kind: 'oneof', values: ['deepseek'] }],
            fn: (a) => importCommand(app, a),
        }]);
}
