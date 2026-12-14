const titleOf = (snapshot) => {
    const title = snapshot?.values?.['title'];
    return typeof title === 'string' && title !== '' ? title : undefined;
};
/** rc1 face: decoded projection values, accepting a record written under a
 *  lower Session format version so a rename survives a format bump. */
const fromProjections = (services, header) => {
    for (const service of services) {
        const read = service?.getProjectionsFromCache;
        if (read === undefined)
            continue;
        try {
            const title = titleOf(read.call(service, header, ['title'], { acceptLowerFormatVersion: true }));
            if (title !== undefined)
                return title;
        }
        catch { /* fail-soft: try the next service/face */ }
    }
    return undefined;
};
/** rc4 face: raw persisted-cache snapshot (zero log I/O). */
const fromSnapshots = (services, header) => {
    for (const service of services) {
        const read = service?.cachedSnapshot;
        if (read === undefined)
            continue;
        try {
            const title = titleOf(read.call(service, header, ['title']));
            if (title !== undefined)
                return title;
        }
        catch { /* fail-soft: try the next service/face */ }
    }
    return undefined;
};
/** Read the cached `title` projection of one persisted session header. */
export const cachedSessionTitle = (services, header) => fromProjections(services, header) ?? fromSnapshots(services, header);
