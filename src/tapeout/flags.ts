import type { Finding, ScanResult } from '../engine/types'
import { FLAGS, N_IN } from './policy.ts'

/**
 * Maps STANDBY's on-device findings to the 8 binary inputs of the on-chain policy circuit.
 * Only the yes/no flags leave the device; never the link, message, file or address itself.
 */

const BY_ID: Record<string, number> = {
  // 0 IMPERSONATION / known bad
  'at-sign': 0, 'fake-support': 0, 'intel-url': 0,
  // 1 SECRET_REQUEST
  'seed-request': 1, 'contains-seed': 1, 'contains-key': 1, 'seed-pasted': 1, 'key-pasted': 1, 'otp-request': 1, credentials: 1,
  // 2 ASSET_DRAIN
  'unlimited-approval': 2, 'approval-for-all': 2, 'blind-sign': 2, 'transfer-from': 2, 'fake-fix': 2,
  // 3 MALWARE
  rtlo: 3, 'double-ext': 3, executable: 3, 'macro-doc': 3, 'magic-mismatch': 3, 'zip-macro': 3, 'zip-exec': 3,
  'ole-macro': 3, 'intel-file': 3, 'script-scheme': 3, 'remote-access': 3,
  // 4 UNKNOWN_PARTY
  'spender-unknown': 4, 'unknown-call': 4, 'complex-call': 4, 'sends-native': 4, 'listing-signature': 4, 'typed-signature': 4,
  // 5 INSECURE
  'no-https': 5, 'ip-host': 5, 'page-http': 5, 'open-network': 5, 'public-wifi': 5, 'evil-twin': 5, 'cert-warning': 5,
  'odd-port': 5, 'odd-scheme': 5, 'portal-data': 5, 'sensitive-on-public': 5,
  // 6 PRESSURE
  urgency: 6, prize: 6, investment: 6, payment: 6, 'claim-bait': 6, 'drainer-words': 6, 'phish-words': 6, 'phish-combo': 6, impersonation: 6,
  // 7 DISGUISE
  shortener: 7, 'tld-high': 7, 'tld-suspicious': 7, 'many-subdomains': 7, 'free-hosting': 7, 'long-url': 7, 'redirect-param': 7, encoded: 7, punycode: 7,
  'padded-name': 7, 'html-attachment': 7, archive: 7, 'legacy-office': 7, 'no-ext': 7, download: 7, installer: 7,
  // small approvals / transfers are normal activity, not a risk flag on their own
  approval: -1, transfer: -1,
}

/** Which flag a single finding raises, or -1 for none. */
export function flagForFinding(f: Finding): number {
  if (f.severity === 'info') return -1
  let id = f.id
  if (id.startsWith('site:')) id = id.slice(5)
  if (id.startsWith('link:')) return f.severity === 'critical' ? 0 : 7 // a link inside a message
  if (id === 'lookalike') return f.severity === 'medium' ? 7 : 0
  if (id === 'permit') return f.severity === 'high' ? 2 : 4
  if (id === 'pdf-active') return f.severity === 'high' ? 3 : 7
  if (id in BY_ID) return BY_ID[id]
  // Unknown future ids: fall back on severity so new checks still reach the policy.
  if (f.severity === 'critical') return 0
  if (f.severity === 'high') return 7
  return -1
}

export interface FlagVector {
  bits: number[]
  /** For each raised flag, the findings that raised it. */
  reasons: { flag: (typeof FLAGS)[number]; findings: Finding[] }[]
}

export function extractFlags(result: Pick<ScanResult, 'findings'>): FlagVector {
  const bits = new Array<number>(N_IN).fill(0)
  const why = new Map<number, Finding[]>()
  for (const f of result.findings) {
    const i = flagForFinding(f)
    if (i < 0) continue
    bits[i] = 1
    why.set(i, [...(why.get(i) ?? []), f])
  }
  return { bits, reasons: [...why.entries()].sort((a, b) => a[0] - b[0]).map(([i, findings]) => ({ flag: FLAGS[i], findings })) }
}
