/**
 * Persisted session-title read across the projection-cache API generations.
 *
 * dsh 0.3.0-rc1 removed `cachedSnapshot` from both `sessionProjections` and
 * `sessionProjectionCache`; the decoded title is now served by
 * `sessionProjections.getProjectionsFromCache(header, ['title'], …)`. rc4 and
 * older hosts only expose the raw `cachedSnapshot` face. Callers try the rc1
 * face first, then the old face, then the header's own `title`.
 *
 * @module dsh-nvim-tui/sessions/projection-title
 */
/** The two read faces, each optional per host generation. Kept here (not in
 *  kernel/types.ts) because this is the only consumer and the structural seam
 *  is exactly these two methods. */
interface TitleReadFace {
    /** 0.3.0-rc1: decoded projection values by header (zero log I/O). */
    getProjectionsFromCache?: (header: unknown, keys?: readonly string[], options?: {
        acceptLowerFormatVersion?: boolean;
    }) => {
        values?: Record<string, unknown>;
    } | undefined;
    /** Pre-0.3.0: raw persisted-cache snapshot by header. */
    cachedSnapshot?: (meta: unknown, keys?: string[]) => {
        values?: Record<string, unknown>;
    } | undefined;
}
/** Read the cached `title` projection of one persisted session header. */
export declare const cachedSessionTitle: (services: readonly (TitleReadFace | undefined)[], header: unknown) => string | undefined;
export {};
