/**
 * Optional live threat-intel hooks. OFF by default.
 *
 * Set VITE_INTEL_PROXY_URL (e.g. http://localhost:8787) and run `npm run intel-proxy`
 * with GSB_API_KEY and/or VT_API_KEY in the environment. API keys stay on the proxy,
 * never in the browser bundle. Files are never uploaded: only their SHA-256 hash is looked up.
 */
import type { Finding } from '../engine'

const PROXY = (import.meta.env.VITE_INTEL_PROXY_URL as string | undefined)?.replace(/\/$/, '')

export const intelEnabled = Boolean(PROXY)

export async function lookupUrl(url: string): Promise<Finding[]> {
  if (!PROXY) return []
  try {
    const res = await fetch(`${PROXY}/api/url?u=${encodeURIComponent(url)}`)
    if (!res.ok) return []
    const j = (await res.json()) as { flagged?: boolean; sources?: string[] }
    return j.flagged
      ? [{ id: 'intel-url', severity: 'critical', title: 'Reported as dangerous by threat-intel feeds', detail: `Listed by ${j.sources?.join(', ') || 'a threat feed'}.` }]
      : [{ id: 'intel-url-clean', severity: 'info', title: 'Not on known threat lists', detail: `Checked against ${j.sources?.join(', ') || 'threat feeds'}.` }]
  } catch {
    return []
  }
}

export async function lookupHash(sha256: string): Promise<Finding[]> {
  if (!PROXY) return []
  try {
    const res = await fetch(`${PROXY}/api/file/${sha256}`)
    if (!res.ok) return []
    const j = (await res.json()) as { known?: boolean; malicious?: number; total?: number }
    if (!j.known) return [{ id: 'intel-file-unknown', severity: 'info', title: 'File not seen by VirusTotal before', detail: 'Brand-new files are not automatically safe.' }]
    return (j.malicious ?? 0) > 0
      ? [{ id: 'intel-file', severity: (j.malicious ?? 0) >= 3 ? 'critical' : 'high', title: `${j.malicious} antivirus engines flag this file`, detail: `VirusTotal: ${j.malicious}/${j.total} engines.` }]
      : [{ id: 'intel-file-clean', severity: 'info', title: 'No antivirus engines flag this file', detail: `VirusTotal: 0/${j.total}.` }]
  } catch {
    return []
  }
}
