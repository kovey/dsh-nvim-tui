/** rc.3 host service faces for /import deepseek and /mcp login/import, kept
 *  in their own kernel module so `agent-extra-types.ts` stays under the
 *  structural export budget. All shapes are structural — the TUI never
 *  statically imports these host packages. */
export {};
