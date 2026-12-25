import type { LlmService } from '../../kernel/types.js';
import type { App } from '../../kernel/app.js';
/** Resolve the llm service through the typed registry or the runtime context
 *  (fake hosts in tests may expose only one of the two access paths). */
export declare const llmServiceOf: (app: App) => LlmService | undefined;
/** Settings namespace for one provider route. The route id and the settings
 *  section name are NOT derivable from each other — 0.1.5 ships provider
 *  `deepseek-official` with ns `llm-deepseek` — so resolve it from the host's
 *  configurable-provider directory instead of guessing `llm-<id>` only. */
export declare const providerSettingsNs: (app: App, providerId: string) => string | undefined;
/** Model ids configured for one provider — read from its settings section (the
 *  same catalog the vision-model switch, /model's validation and the /settings
 *  overview use). The section is resolved through {@link providerSettingsNs}
 *  (or the `llm-<provider>` fallback). Best-effort: returns [] when the section
 *  is absent or the schema is unrecognized; never throws. */
export declare const configuredModels: (app: App, providerId: string, settingsNs?: string) => string[];
/** Catalog for one provider: `deepseek-account` advertises its served models
 *  dynamically through `llm.listModels` (the account /models listing), while
 *  every other provider keeps the static settings catalog. Best-effort: an
 *  absent/empty/failed listing yields [] (never throws). */
export declare const providerCatalogModels: (app: App, providerId: string, settingsNs?: string) => Promise<string[]>;
/** Shared catalog rows for the /models directory AND the /model picker:
 *  current header (`act:current`), provider group rows (`prov:<id>`),
 *  switchable model rows (`switch:{provider,model}`). null = llm service
 *  absent; [] = no providers registered. */
export declare const modelCatalogRows: (app: App) => Promise<Array<{
    label: string;
    value: string;
    active?: boolean;
}> | null>;
/** /models — provider/model catalog popup (sessions-style browse + act):
 *  current selection, live providers with their configured models
 *  (Enter switches), and not-yet-assembled providers pointing at their
 *  settings section. */
export declare const modelsCommand: (app: App) => Promise<void>;
export declare function installModelsCommand(app: App): void;
