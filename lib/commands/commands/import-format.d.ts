import type { DeepseekImportLine } from '../../kernel/host-extra-types.js';
export interface ImportProgressState {
    downloadBucket: number;
    lastProgress: number;
}
export declare const createImportProgressState: () => ImportProgressState;
export declare const formatByteSize: (bytes: number) => string;
/** Parse one NDJSON line of `/api/deepseek-chat-import/account`. */
export declare const parseDeepseekImportLine: (raw: string) => DeepseekImportLine;
/** Read a streaming NDJSON response, emitting one typed line per `\n`. */
export declare const readNdjsonStream: (body: ReadableStream<Uint8Array>, onLine: (line: DeepseekImportLine) => void, signal?: AbortSignal) => Promise<void>;
/** Throttle chat notices: export/outcome always; download every 10%; progress
 *  at the first 3, every 10th, and the final session. */
export declare const shouldReportImportLine: (line: DeepseekImportLine, state: ImportProgressState) => boolean;
export declare const formatDeepseekImportLine: (line: DeepseekImportLine) => string;
