export const ACCOUNT_PROVIDER_ID = 'deepseek-account';
const REF_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const isModelSelection = (value) => {
    const candidate = value;
    return typeof candidate?.currentSelection === 'function' && typeof candidate?.saveSelection === 'function';
};
/** Resolve the host default-model service through runtimeCtx (canonical for the
 *  TUI) or the typed service registry (tests and alternate compositions). */
const defaultModelOf = (app) => {
    const rt = app.runtimeCtx;
    if (isModelSelection(rt?.agentDefaultModel))
        return rt.agentDefaultModel;
    if (isModelSelection(rt?.get?.('agentDefaultModel')))
        return rt.get('agentDefaultModel');
    const viaSvc = typeof app.svc === 'function' ? app.svc('agentDefaultModel') : undefined;
    return isModelSelection(viaSvc) ? viaSvc : undefined;
};
const profileAt = (value, path) => {
    let profile = value;
    for (const key of path) {
        if (profile === null || typeof profile !== 'object')
            return undefined;
        profile = Reflect.get(profile, key);
    }
    return profile;
};
/** Extract `apiKeyEnv` from one provider profile, following the provider
 *  directory's settingsPath from the namespace section root (official shape:
 *  llm-pi-ai keeps every route under `providers.<route>`). */
const apiKeyEnvOf = (namespaces, provider) => {
    if (provider.settingsNs === undefined || provider.settingsNs === '')
        return undefined;
    const section = namespaces.find((entry) => entry.ns === provider.settingsNs)?.value;
    const profile = profileAt(section, provider.settingsPath ?? []);
    if (profile === null || typeof profile !== 'object')
        return undefined;
    const ref = Reflect.get(profile, 'apiKeyEnv');
    return typeof ref === 'string' && ref !== '' ? ref : undefined;
};
const credentialConfigured = async (credentials, ref) => {
    if (!REF_NAME.test(ref))
        return false;
    const info = await credentials.describe?.(ref);
    return info?.configured === true;
};
/** Official `hasProviderApiKey`: true when any non-account configurable provider
 *  names an apiKeyEnv whose credential reference is configured. undefined when
 *  settings/credentials are absent or unreadable — callers must not overwrite
 *  the default in that case (fail closed). */
const hasConfiguredProviderApiKey = async (app, llm) => {
    const settings = app.svc('settings');
    const credentials = app.svc('credentials');
    if (typeof settings?.describe !== 'function' || typeof credentials?.describe !== 'function')
        return undefined;
    try {
        const namespaces = settings.describe({ redactSecrets: true });
        for (const provider of llm.listConfigurableProviders?.() ?? []) {
            if (provider.provider === ACCOUNT_PROVIDER_ID)
                continue;
            const ref = apiKeyEnvOf(namespaces, provider);
            if (ref === undefined)
                continue;
            if (await credentialConfigured(credentials, ref))
                return true;
        }
        return false;
    }
    catch {
        return undefined;
    }
};
const modelEntry = (item) => {
    const id = typeof item?.id === 'string' ? item.id : '';
    if (id === '' || id === 'undefined')
        return undefined;
    const reasoning = item.reasoning;
    const defaultEffort = reasoning?.defaultEffort;
    return typeof defaultEffort === 'string' && defaultEffort !== '' ? { id, defaultEffort } : { id };
};
const accountModelEntries = async (llm) => {
    if (typeof llm.listModels !== 'function')
        return [];
    try {
        const listed = await llm.listModels(ACCOUNT_PROVIDER_ID);
        const entries = [];
        for (const item of listed ?? []) {
            const entry = modelEntry(item);
            if (entry !== undefined)
                entries.push(entry);
        }
        return entries;
    }
    catch {
        return [];
    }
};
/** Official-equivalent `initializeDefaultModel`: call after sign-in succeeds. */
export const initializeAccountDefaultModel = async (app) => {
    const llm = app.svc('llm');
    if (llm === undefined)
        return { status: 'credentials-unavailable' };
    const providerKey = await hasConfiguredProviderApiKey(app, llm);
    if (providerKey === undefined)
        return { status: 'credentials-unavailable' };
    if (providerKey)
        return { status: 'retained-provider-key' };
    const models = await accountModelEntries(llm);
    const first = models[0];
    if (first === undefined)
        return { status: 'no-models' };
    const defaultModel = defaultModelOf(app);
    if (defaultModel === undefined)
        return { status: 'error' };
    let saved;
    try {
        saved = defaultModel.currentSelection();
    }
    catch {
        saved = undefined;
    }
    if (saved?.provider === ACCOUNT_PROVIDER_ID && models.some((entry) => entry.id === saved.model)) {
        return {
            status: 'retained-saved',
            model: saved.model,
            ...(saved.reasoningEffort === undefined ? {} : { reasoningEffort: saved.reasoningEffort }),
        };
    }
    const next = {
        provider: ACCOUNT_PROVIDER_ID,
        model: first.id,
        ...(first.defaultEffort === undefined ? {} : { reasoningEffort: first.defaultEffort }),
    };
    try {
        await defaultModel.saveSelection(next);
    }
    catch {
        return { status: 'error', model: first.id };
    }
    return {
        status: 'switched',
        model: first.id,
        ...(first.defaultEffort === undefined ? {} : { reasoningEffort: first.defaultEffort }),
    };
};
