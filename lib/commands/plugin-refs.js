const PACKAGE_NAME = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/u;
const MAX_CANDIDATES = 20;
export const isPluginPackageName = (value) => PACKAGE_NAME.test(value);
/** Escape a mention label the way the host's grammar parses it. */
export const escapePluginLabel = (label) => label.replace(/\\/g, '\\\\').replace(/[\[\]]/g, '\\$&');
/** Canonical mention `@[label](dsh-plugin:<package>)`. */
export const formatPluginMention = (packageName, label) => `@[${escapePluginLabel(label)}](dsh-plugin:${packageName})`;
const labelOf = (entry, pkg) => {
    const id = typeof entry['entryId'] === 'string' ? entry['entryId'].trim() : '';
    return id === '' ? pkg : id;
};
const matches = (pkg, label, needle) => needle === '' || pkg.toLowerCase().includes(needle) || label.toLowerCase().includes(needle);
/** Pure entry-list → candidate conversion (exported for smoke). */
export const pluginEntriesToCandidates = (entries, query, limit = MAX_CANDIDATES) => {
    const needle = (query ?? '').trim().toLowerCase();
    const seen = new Set();
    const out = [];
    for (const raw of entries) {
        if (typeof raw !== 'object' || raw === null)
            continue;
        const entry = raw;
        const pkg = typeof entry['moduleName'] === 'string' ? entry['moduleName'].trim() : '';
        if (pkg === '' || !isPluginPackageName(pkg))
            continue;
        const label = labelOf(entry, pkg);
        if (!matches(pkg, label, needle) || seen.has(pkg))
            continue;
        seen.add(pkg);
        const display = label === pkg ? label : `${label} · ${pkg}`;
        out.push({ path: `🔌 ${display}`, mention: formatPluginMention(pkg, label) });
        if (out.length >= limit)
            break;
    }
    return out;
};
/** Live candidates from the optional `pluginInventory` service. */
export const pluginCandidates = async (app, query) => {
    try {
        const inv = app.svc('pluginInventory');
        if (typeof inv?.list !== 'function')
            return [];
        const snapshot = await inv.list();
        const entries = Array.isArray(snapshot?.entries) ? snapshot.entries : [];
        return pluginEntriesToCandidates(entries, query);
    }
    catch {
        return [];
    }
};
