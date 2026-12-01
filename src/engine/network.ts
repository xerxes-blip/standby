import { buildResult } from './scoring'
import type { Finding, ScanResult } from './types'

export interface NetworkSnapshot {
  online: boolean
  protocol: string
  isSecureContext: boolean
  hostname: string
  /** From the Network Information API (Chrome/Android only). */
  connection?: { type?: string; effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean } | null
}

export interface WifiAnswers {
  publicWifi?: boolean
  noPassword?: boolean
  captivePortalAsked?: boolean
  duplicateName?: boolean
  vpnOn?: boolean
  sensitiveTask?: boolean
  certWarning?: boolean
}

export const WIFI_QUESTIONS: { key: keyof WifiAnswers; q: string; risky: boolean }[] = [
  { key: 'publicWifi', q: 'Is this public Wi-Fi (café, airport, hotel, event)?', risky: true },
  { key: 'noPassword', q: 'Did it connect without any password?', risky: true },
  { key: 'captivePortalAsked', q: 'Did a sign-in page ask for personal details, a social login, or to install something?', risky: true },
  { key: 'duplicateName', q: 'Are there two networks nearby with almost the same name?', risky: true },
  { key: 'certWarning', q: 'Have you seen a browser "Your connection is not private" warning on this network?', risky: true },
  { key: 'sensitiveTask', q: 'Are you about to use banking, payments or a crypto wallet?', risky: true },
  { key: 'vpnOn', q: 'Is a trusted VPN switched on?', risky: false },
]

export function checkNetwork(snap: NetworkSnapshot, wifi: WifiAnswers = {}): ScanResult {
  const f: Finding[] = []
  const details: Record<string, string> = {}
  details['Online'] = snap.online ? 'Yes' : 'No'
  details['This page'] = snap.protocol === 'https:' ? 'Encrypted (https)' : snap.hostname === 'localhost' || snap.hostname === '127.0.0.1' ? 'Local preview (http on this device)' : 'Not encrypted (http)'
  const c = snap.connection
  if (c) {
    if (c.type) details['Connection type'] = c.type
    if (c.effectiveType) details['Speed class'] = c.effectiveType
    if (c.downlink !== undefined) details['Approx. speed'] = `${c.downlink} Mbps`
    if (c.rtt !== undefined) details['Latency'] = `${c.rtt} ms`
  } else {
    details['Connection type'] = "Your browser doesn't share this"
  }

  if (!snap.online) f.push({ id: 'offline', severity: 'info', title: "You're offline", detail: 'Nothing to check right now.' })
  if (snap.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(snap.hostname)) {
    f.push({ id: 'page-http', severity: 'medium', title: 'This page is not encrypted', detail: 'Someone on the network could read or change what you see.' })
  }
  if (c?.type === 'wifi') f.push({ id: 'on-wifi', severity: 'info', title: "You're on Wi-Fi", detail: 'Fine at home. On public Wi-Fi, answer the checklist below.' })
  if (c?.type === 'cellular') f.push({ id: 'on-cellular', severity: 'info', title: "You're on mobile data", detail: 'Mobile data is generally safer than open public Wi-Fi.' })
  if (c?.effectiveType && ['slow-2g', '2g'].includes(c.effectiveType)) {
    f.push({ id: 'slow', severity: 'info', title: 'Very slow connection', detail: 'Pages may half-load; be careful with half-loaded payment forms.' })
  }

  const isPublic = wifi.publicWifi === true
  if (isPublic) f.push({ id: 'public-wifi', severity: 'low', title: 'Public Wi-Fi', detail: 'Other people share this network. Keep sensitive logins for mobile data or a VPN.' })
  if (wifi.noPassword) f.push({ id: 'open-network', severity: 'low', title: 'Open network with no password', detail: 'Traffic on open Wi-Fi can be watched by anyone nearby.' })
  if (wifi.captivePortalAsked) f.push({ id: 'portal-data', severity: 'medium', title: 'Sign-in page wanted personal info or an install', detail: "Real hotspots don't need you to install apps or give passwords for other accounts." })
  if (wifi.duplicateName) f.push({ id: 'evil-twin', severity: 'high', title: 'Possible fake hotspot ("evil twin")', detail: 'Attackers copy a real network name to intercept traffic. Ask staff for the exact name.' })
  if (wifi.certWarning) f.push({ id: 'cert-warning', severity: 'high', title: 'Certificate warnings on this network', detail: 'This can mean someone is intercepting your connection. Disconnect.' })
  if (wifi.sensitiveTask && (isPublic || wifi.noPassword) && !wifi.vpnOn) {
    f.push({ id: 'sensitive-on-public', severity: 'medium', title: 'Banking or wallet use on public Wi-Fi without a VPN', detail: 'Switch to mobile data or turn on a trusted VPN first.' })
  }
  if (wifi.vpnOn && (isPublic || wifi.noPassword)) f.push({ id: 'vpn', severity: 'info', title: 'VPN is on', detail: 'Good. That protects most of your traffic on shared networks.' })

  f.push({
    id: 'browser-limits',
    severity: 'info',
    title: 'What a website can and cannot see',
    detail: "Browsers don't let websites read your Wi-Fi name, its security type or other devices on it. A future STANDBY mobile app could check those directly.",
  })

  return buildResult('network', f, {
    safeSummary: "Looks OK: nothing risky detected from what your browser can see.",
    details,
  })
}
