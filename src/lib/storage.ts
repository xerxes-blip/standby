import type { ScanKind, ScanResult, Verdict } from '../engine'
import { redactSecrets } from '../engine'
import { combinedVerdict, extractFlags, simulatePolicy } from '../tapeout'

export interface HistoryEntry {
  id: string
  at: number
  kind: ScanKind
  input: string
  verdict: Verdict
  score: number
  summary: string
}

export interface WaitlistEntry {
  id: string
  at: number
  email: string
  group: string
  threats: string[]
  threatsOther: string
  currentProtection: string
  wish: string
}

const H = 'standby.history.v1'
const W = 'standby.waitlist.v1'
const V = 'standby.voice.v1'

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

function readRaw(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : undefined
  } catch {
    return undefined // corrupted JSON or storage disabled
  }
}
const str = (v: unknown, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : v == null ? '' : String(v).slice(0, max))
const validTime = (t: number) => (Number.isFinite(t) && Math.abs(t) <= 8.64e15 ? t : 0)
const uniqueId = (seen: Set<string>, v: unknown) => {
  let id = str(v, 40) || uid()
  while (seen.has(id)) id = uid()
  seen.add(id)
  return id
}
const VERDICTS: Verdict[] = ['safe', 'caution', 'danger']
const KINDS: ScanKind[] = ['link', 'message', 'file', 'wallet', 'network']

/** Keep only well-formed rows so a corrupted or tampered localStorage value can never crash a page. */
export function sanitizeHistory(v: unknown): HistoryEntry[] {
  if (!Array.isArray(v)) return []
  const out: HistoryEntry[] = []
  const seen = new Set<string>()
  for (const e of v.slice(0, 200)) {
    if (!e || typeof e !== 'object') continue
    const o = e as Record<string, unknown>
    if (!VERDICTS.includes(o.verdict as Verdict) || !KINDS.includes(o.kind as ScanKind)) continue
    const at = Number(o.at)
    out.push({ id: uniqueId(seen, o.id), at: validTime(at), kind: o.kind as ScanKind, input: redactSecrets(str(o.input, 200)), verdict: o.verdict as Verdict, score: Math.max(0, Math.min(100, Number(o.score) || 0)), summary: str(o.summary, 300) })
  }
  return out
}
export function sanitizeWaitlist(v: unknown): WaitlistEntry[] {
  if (!Array.isArray(v)) return []
  const out: WaitlistEntry[] = []
  const seen = new Set<string>()
  for (const e of v.slice(0, 5000)) {
    if (!e || typeof e !== 'object') continue
    const o = e as Record<string, unknown>
    const at = Number(o.at)
    out.push({
      id: uniqueId(seen, o.id), at: validTime(at), email: str(o.email, 320), group: str(o.group, 40),
      threats: Array.isArray(o.threats) ? o.threats.map((t) => str(t, 100)) : [], threatsOther: str(o.threatsOther), currentProtection: str(o.currentProtection), wish: str(o.wish),
    })
  }
  return out
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage full or disabled */
  }
}

export function getHistory(): HistoryEntry[] {
  return sanitizeHistory(readRaw(H))
}
export function addHistory(kind: ScanKind, input: string, r: ScanResult, verdict: Verdict = r.verdict): HistoryEntry {
  // Never keep secrets: redact anything that looks like a recovery phrase or private key.
  // `verdict` is the final verdict shown to the user (stricter of the engine and the TapeOut policy).
  const entry: HistoryEntry = { id: uid(), at: Date.now(), kind, input: redactSecrets(input).slice(0, 200), verdict, score: r.score, summary: r.summary }
  write(H, [entry, ...getHistory()].slice(0, 200))
  window.dispatchEvent(new Event('standby:history'))
  return entry
}
/** The verdict and summary the user actually saw: escalated by the TapeOut policy when it is stricter. */
export function finalForHistory(r: ScanResult): [ScanResult, Verdict] {
  const flags = extractFlags(r)
  const verdict = combinedVerdict(r.verdict, simulatePolicy(flags.bits).verdict)
  if (verdict === r.verdict) return [r, verdict]
  const top = flags.reasons[0]?.flag.label.toLowerCase() ?? 'risk signals combined'
  return [{ ...r, summary: `${verdict === 'danger' ? 'Danger' : 'Caution'}: policy circuit ${verdict === 'danger' ? 'blocks' : 'flags'} this: ${top}.` }, verdict]
}

export function clearHistory() {
  write(H, [])
  window.dispatchEvent(new Event('standby:history'))
}

export function getWaitlist(): WaitlistEntry[] {
  return sanitizeWaitlist(readRaw(W))
}
export function addWaitlist(e: Omit<WaitlistEntry, 'id' | 'at'>): WaitlistEntry {
  const entry = { ...e, id: uid(), at: Date.now() }
  write(W, [...getWaitlist(), entry])
  return entry
}
export function clearWaitlist() {
  write(W, [])
}

export function getVoiceOn(): boolean {
  const v = readRaw(V)
  return typeof v === 'boolean' ? v : true
}
export function setVoiceOn(v: boolean) {
  write(V, v)
  window.dispatchEvent(new Event('standby:voice'))
}

/** CSV-safe cell: quotes when needed and neutralises spreadsheet formulas (=, +, -, @, tab, CR) to stop CSV injection. */
export function csvCell(v: string) {
  let s = String(v ?? '')
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
  return /[",\r\n]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s
}
export function waitlistCsv(rows: WaitlistEntry[]): string {
  const header = ['submitted_at', 'email', 'group', 'threats', 'threats_other', 'current_protection', 'wish_detected']
  const lines = rows.map((r) => [new Date(r.at).toISOString(), r.email, r.group, r.threats.join('; '), r.threatsOther, r.currentProtection, r.wish].map(csvCell).join(','))
  return [header.join(','), ...lines].join('\r\n')
}
