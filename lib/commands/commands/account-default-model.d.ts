/** Official-equivalent default model initialization after DeepSeek account
 *  sign-in. Mirrors `initializeDefaultModel` in dsh-api-settings-controller:
 *  keep the current default when any non-account configurable provider has a
 *  configured API-key reference; otherwise save the first `deepseek-account`
 *  catalog model, retaining a saved account model and its reasoning effort
 *  while the account listing still names it. Never reads or prints a token. */
import type { App } from '../../kernel/app.js';
export declare const ACCOUNT_PROVIDER_ID = "deepseek-account";
export type DefaultModelInitStatus = 'switched' | 'retained-provider-key' | 'retained-saved' | 'no-models' | 'credentials-unavailable' | 'error';
export interface DefaultModelInitResult {
    status: DefaultModelInitStatus;
    model?: string;
    reasoningEffort?: string;
}
/** Official-equivalent `initializeDefaultModel`: call after sign-in succeeds. */
export declare const initializeAccountDefaultModel: (app: App) => Promise<DefaultModelInitResult>;
