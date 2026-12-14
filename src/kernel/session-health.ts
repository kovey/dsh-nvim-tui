/**
 * dsh_tui kernel module: SESSION-LOG HEALTH.
 *
 * Motivation (real incident): a session carried an `invalid persisted inbox
 * splice` fault, so every projection of it threw and /sessions simply errored —
 * while the log itself was perfectly intact. Nothing on the UI side told the
 * user whether the session was lost or merely had one bad envelope, and there
 * was no repair entry point.
 *
 * This module only INSPECTS. It lives in kernel/ (not deps/) because the
 * command layer may import kernel/ + feed/ only.
 *
 * @module dsh-nvim-tui/kernel/session-health
 */
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'
import { zstdDecompressSync } from 'node:zlib'

/** One session's on-disk health, for /doctor. */
export interface SessionHealth {
  id: string
  /** Log file inspected (relative name), or '' when none was found. */
  log: string
  status: 'ok' | 'unreadable' | 'empty' | 'backup-only'
  /** Bytes of the log, when it was found. */
  bytes: number
  /**
   * A `*.corrupt-backup` sibling exists: the host left it after a log fault.
   * This is the ONLY on-disk evidence that a session ever went wrong — the log
   * may decompress perfectly and still carry the bad envelope, which is exactly
   * the case that motivated this check (real session: a backup sibling next to
   * a healthy-looking log, and every projection of it threw
   * `invalid persisted inbox splice`). Decompression alone reported it "ok",
   * so the backup has to be reported separately.
   */
  hadFault: boolean
}

/**
 * Inspect one session directory: is its log readable, and did it ever fault?
 *
 * Motivation (real incident): a session accumulated an `invalid persisted inbox
 * splice` fault, so every projection of it threw — while the log itself was
 * intact. The user could not tell "the log is fine, one envelope is bad" from
 * "this session is lost": /sessions just errored. This separates those cases.
 *
 * Readability is decided by DECOMPRESSING, not by looking at the magic bytes.
 * Measured behaviour (node:zlib): a torn write keeps a VALID header and fails
 * the frame — Node 24.18 yielded an EMPTY buffer, while the Node 24.22.3
 * engines floor throws `Z_BUF_ERROR: unexpected end of file`. Both mean the
 * same thing (the write was torn), so both are reported as `empty`; a foreign
 * or corrupted frame (unknown prefix, bad checksum) stays `unreadable`.
 * A header/magic-byte check would call the torn file fine.
 */
export function checkSessionLog(dir: string): SessionHealth {
  const id = basename(dir)
  let names: string[] = []
  try {
    names = readdirSync(dir)
  } catch {
    return { id, log: '', status: 'unreadable', bytes: 0, hadFault: false }
  }
  const hadFault = names.some((n) => n.includes('corrupt-backup'))
  const log = names.find((n) => n.endsWith('.jsonl.zstd') && !n.includes('corrupt-backup')) ?? ''
  if (log === '') {
    return { id, log: '', status: hadFault ? 'backup-only' : 'unreadable', bytes: 0, hadFault }
  }
  const full = join(dir, log)
  let bytes = 0
  try {
    bytes = statSync(full).size
  } catch {}
  try {
    const raw = readFileSync(full)
    if (raw.length === 0) return { id, log, status: 'empty', bytes, hadFault }
    let plain: Buffer
    try {
      plain = zstdDecompressSync(raw)
    } catch (err) {
      // Truncated frame: the Node 24.18 behaviour (empty buffer) became
      // `Z_BUF_ERROR: unexpected end of file` at the 24.22.3 engines floor.
      // Anything else (unknown prefix, checksum/size damage) stays unreadable.
      if ((err as { code?: unknown }).code !== 'Z_BUF_ERROR') throw err
      return { id, log, status: 'empty', bytes, hadFault }
    }
    if (plain.length === 0) return { id, log, status: 'empty', bytes, hadFault }
    return { id, log, status: 'ok', bytes, hadFault }
  } catch {
    return { id, log, status: 'unreadable', bytes, hadFault }
  }
}
