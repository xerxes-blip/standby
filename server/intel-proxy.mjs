#!/usr/bin/env node
/**
 * Optional STANDBY threat-intel proxy (no dependencies). OFF unless you run it.
 *
 *   GSB_API_KEY=... VT_API_KEY=... node server/intel-proxy.mjs
 *   then build/run the app with VITE_INTEL_PROXY_URL=http://localhost:8787
 *
 * - GET /api/url?u=<url>      -> Google Safe Browsing v4 lookup  { flagged, sources }
 * - GET /api/file/<sha256>    -> VirusTotal v3 file report         { known, malicious, total }
 * Keys stay on this server. Files are never uploaded: only hashes are looked up.
 */
import http from 'node:http'

const PORT = Number(process.env.PORT ?? 8787)
const GSB = process.env.GSB_API_KEY
const VT = process.env.VT_API_KEY
const ORIGIN = process.env.ALLOW_ORIGIN ?? '*'

const send = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': ORIGIN })
  res.end(JSON.stringify(body))
}

async function checkUrl(u) {
  const sources = []
  let flagged = false
  if (GSB) {
    sources.push('Google Safe Browsing')
    const r = await fetch(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${GSB}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client: { clientId: 'standby-mvp', clientVersion: '0.1.0' },
        threatInfo: {
          threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE', 'POTENTIALLY_HARMFUL_APPLICATION'],
          platformTypes: ['ANY_PLATFORM'],
          threatEntryTypes: ['URL'],
          threatEntries: [{ url: u }],
        },
      }),
    })
    const j = await r.json()
    if (j.matches?.length) flagged = true
  }
  if (VT) {
    sources.push('VirusTotal')
    const id = Buffer.from(u).toString('base64url')
    const r = await fetch(`https://www.virustotal.com/api/v3/urls/${id}`, { headers: { 'x-apikey': VT } })
    if (r.ok) {
      const j = await r.json()
      if ((j.data?.attributes?.last_analysis_stats?.malicious ?? 0) > 1) flagged = true
    }
  }
  return { flagged, sources }
}

async function checkHash(sha) {
  if (!VT) return { known: false }
  const r = await fetch(`https://www.virustotal.com/api/v3/files/${sha}`, { headers: { 'x-apikey': VT } })
  if (r.status === 404) return { known: false }
  const j = await r.json()
  const s = j.data?.attributes?.last_analysis_stats ?? {}
  const total = Object.values(s).reduce((a, b) => a + b, 0)
  return { known: true, malicious: s.malicious ?? 0, total }
}

http
  .createServer(async (req, res) => {
    if (req.method === 'OPTIONS') return send(res, 204, {})
    const url = new URL(req.url, 'http://x')
    try {
      if (url.pathname === '/api/url' && url.searchParams.get('u')) return send(res, 200, await checkUrl(url.searchParams.get('u')))
      const m = url.pathname.match(/^\/api\/file\/([a-f0-9]{64})$/i)
      if (m) return send(res, 200, await checkHash(m[1].toLowerCase()))
      send(res, 404, { error: 'not found' })
    } catch (e) {
      send(res, 502, { error: String(e) })
    }
  })
  .listen(PORT, () => console.log(`STANDBY intel proxy on :${PORT} (GSB ${GSB ? 'on' : 'off'}, VirusTotal ${VT ? 'on' : 'off'})`))
