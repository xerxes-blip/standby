import type { ScanKind, ScanResult, Verdict } from '../engine'
import { redactSecrets } from '../engine'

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

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage full or disabled */
  }
}
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

export function getHistory(): HistoryEntry[] {
  return read<HistoryEntry[]>(H, [])
}
export function addHistory(kind: ScanKind, input: string, r: ScanResult): HistoryEntry {
  // Never keep secrets: redact anything that looks like a recovery phrase or private key.
  const entry: HistoryEntry = { id: uid(), at: Date.now(), kind, input: redactSecrets(input).slice(0, 200), verdict: r.verdict, score: r.score, summary: r.summary }
  write(H, [entry, ...getHistory()].slice(0, 200))
  window.dispatchEvent(new Event('standby:history'))
  return entry
}
export function clearHistory() {
  write(H, [])
  window.dispatchEvent(new Event('standby:history'))
}

export function getWaitlist(): WaitlistEntry[] {
  return read<WaitlistEntry[]>(W, [])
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
  return read<boolean>(V, true)
}
export function setVoiceOn(v: boolean) {
  write(V, v)
  window.dispatchEvent(new Event('standby:voice'))
}

function csvCell(v: string) {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}
export function waitlistCsv(rows: WaitlistEntry[]): string {
  const header = ['submitted_at', 'email', 'group', 'threats', 'threats_other', 'current_protection', 'wish_detected']
  const lines = rows.map((r) => [new Date(r.at).toISOString(), r.email, r.group, r.threats.join('; '), r.threatsOther, r.currentProtection, r.wish].map(csvCell).join(','))
  return [header.join(','), ...lines].join('\n')
}
