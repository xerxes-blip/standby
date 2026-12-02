import { Download, FileSearch, Globe, History, MessageSquareWarning, Trash2, UploadCloud, Volume2, VolumeX, Wallet, Wifi } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, useParams } from 'react-router-dom'
import { AlertCard, VerdictPill } from '../components/AlertCard'
import {
  analyzeFile, buildResult, checkLink, checkNetwork, checkWallet, mergeFindings, messageLinkResults, scanMessage, sha256Hex, WIFI_QUESTIONS,
  type NetworkSnapshot, type ScanKind, type ScanResult, type WifiAnswers,
} from '../engine'
import { intelEnabled, lookupHash, lookupUrl } from '../lib/intel'
import { addHistory, clearHistory, finalForHistory, getHistory, getVoiceOn, setVoiceOn, type HistoryEntry } from '../lib/storage'
import { stopSpeaking, voiceSupported } from '../lib/voice'
import { warmUpPolicy } from '../tapeout'

const TABS = [
  { id: 'link', label: 'Links', Icon: Globe },
  { id: 'message', label: 'Messages', Icon: MessageSquareWarning },
  { id: 'file', label: 'Files', Icon: FileSearch },
  { id: 'wallet', label: 'Wallet', Icon: Wallet },
  { id: 'network', label: 'Network', Icon: Wifi },
  { id: 'history', label: 'Activity', Icon: History },
] as const

// The voice alert is spoken by <AlertCard> once the TapeOut policy verdict is in.
// History stores the FINAL verdict the user saw: the stricter of the on-device score and the policy circuit
// (the circuit's on-chain answer is only accepted when it equals these same published gates).
function report(kind: ScanKind, input: string, r: ScanResult) {
  addHistory(kind, input, ...finalForHistory(r))
}

export default function Scan() {
  const { tab = 'link' } = useParams()
  const [voice, setVoice] = useState(getVoiceOn())
  useEffect(() => {
    warmUpPolicy()
    return () => stopSpeaking()
  }, [])
  const current = TABS.find((t) => t.id === tab) ?? TABS[0]

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Scanner</h1>
          <p className="mt-1 text-fog">Paste it, drop it, or describe it. STANDBY tells you if it’s safe, in plain words.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full border px-2.5 py-1 text-xs ${intelEnabled ? 'border-teal/50 text-teal' : 'border-line text-fog'}`} title="Live threat-intel feeds are optional and configured on a proxy server">
            Live threat intel: {intelEnabled ? 'on' : 'off (on-device checks)'}
          </span>
          <button
            type="button"
            className={`btn-ghost !py-1.5 ${voice ? '!border-teal/50 !text-teal' : ''}`}
            aria-pressed={voice}
            disabled={!voiceSupported()}
            onClick={() => { const v = !voice; setVoice(v); setVoiceOn(v); if (!v) stopSpeaking() }}
          >
            {voice ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />} Voice alerts {voice ? 'on' : 'off'}
          </button>
        </div>
      </div>

      <div role="tablist" aria-label="Scan type" className="mb-6 flex gap-1 overflow-x-auto rounded-2xl border border-line bg-night p-1.5">
        {TABS.map(({ id, label, Icon }) => (
          <NavLink key={id} to={`/scan/${id}`} role="tab" aria-selected={current.id === id}
            className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${current.id === id ? 'bg-panel2 text-teal shadow-inner' : 'text-fog hover:text-snow'}`}>
            <Icon className="h-4 w-4" /> {label}
          </NavLink>
        ))}
      </div>

      <div role="tabpanel">
        {current.id === 'link' && <LinkTab />}
        {current.id === 'message' && <MessageTab />}
        {current.id === 'file' && <FileTab />}
        {current.id === 'wallet' && <WalletTab />}
        {current.id === 'network' && <NetworkTab />}
        {current.id === 'history' && <HistoryTab />}
      </div>
    </main>
  )
}

function Panel({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="card p-5 sm:p-6">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mb-4 mt-1 text-sm text-fog">{hint}</p>
      {children}
    </div>
  )
}

function Examples({ items, onPick }: { items: [string, string][]; onPick: (v: string) => void }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
      <span className="text-fog">Try:</span>
      {items.map(([label, v]) => (
        <button type="button" key={label} onClick={() => onPick(v)} className="rounded-full border border-line px-2.5 py-1 text-fog hover:border-teal/50 hover:text-teal">{label}</button>
      ))}
    </div>
  )
}

function Layout({ form, result }: { form: React.ReactNode; result: ScanResult | null }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <div>{form}</div>
      <div>{result ? <AlertCard result={result} /> : <EmptyResult />}</div>
    </div>
  )
}

function EmptyResult() {
  return (
    <div className="card grid h-full min-h-64 place-items-center p-8 text-center text-fog">
      <div>
        <p className="font-semibold text-snow">Your result appears here</p>
        <p className="mt-1 text-sm">Green means no warning signs, amber means be careful, red means stop.</p>
      </div>
    </div>
  )
}

/* ---------------- LINK ---------------- */
function LinkTab() {
  const [url, setUrl] = useState('')
  const [result, setResult] = useState<ScanResult | null>(null)
  const run = async (v = url) => {
    if (!v.trim()) return
    setUrl(v)
    let r = checkLink(v)
    setResult(r)
    if (intelEnabled) {
      r = mergeFindings(r, await lookupUrl(v))
      setResult(r)
    }
    report('link', v, r)
  }
  return (
    <Layout
      result={result}
      form={
        <Panel title="Check a link" hint="Paste any link from a message, email, post or search result before you open it.">
          <form onSubmit={(e) => { e.preventDefault(); run() }} className="flex flex-col gap-3 sm:flex-row">
            <label htmlFor="url" className="sr-only">Link</label>
            <input id="url" className="input font-mono" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} autoComplete="off" spellCheck={false} />
            <button className="btn-primary shrink-0" type="submit">Check link</button>
          </form>
          <Examples onPick={run} items={[
            ['Fake MetaMask', 'https://metamask-wallet-support.com/connect-wallet'],
            ['Homoglyph PayPal', 'https://xn--pypal-4ve.com/signin'],
            ['Airdrop claim', 'http://mantle-airdrop.xyz/claim?seed=1'],
            ['Official Uniswap', 'https://app.uniswap.org/swap'],
          ]} />
        </Panel>
      }
    />
  )
}

/* ---------------- MESSAGE ---------------- */
function MessageTab() {
  const [text, setText] = useState('')
  const [result, setResult] = useState<ScanResult | null>(null)
  const [links, setLinks] = useState<ReturnType<typeof messageLinkResults>>([])
  const run = (v = text) => {
    if (!v.trim()) return
    setText(v)
    const r = scanMessage(v)
    setResult(r)
    setLinks(messageLinkResults(v))
    report('message', v, r)
  }
  return (
    <Layout
      result={result}
      form={
        <Panel title="Check a message" hint="Paste an SMS, DM, WhatsApp, Telegram or email. We look for scam tactics and check every link inside.">
          <label htmlFor="msg" className="sr-only">Message</label>
          <textarea id="msg" rows={8} className="input" placeholder="Paste the message here…" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn-primary mt-3 w-full" type="button" onClick={() => run()}>Scan message</button>
          <Examples onPick={run} items={[
            ['Bank SMS', 'Dear customer, your GTBank account has been restricted due to unusual sign-in. Verify within 24 hours at http://gtbank-verify.top/login to avoid suspension.'],
            ['Fake support DM', 'Hello, I am from the MetaMask support team. We noticed an issue with your wallet. To rectify it, validate your wallet at https://metamask-sync.app and enter your 12-word recovery phrase. Contact us on Telegram.'],
            ['OTP trick', 'Hi, it is me, I sent my verification code to your number by mistake. Please send me the 6-digit code quickly!'],
            ['Normal', 'Hey! Are we still on for lunch tomorrow at 1pm? Here is the place: https://maps.google.com/?q=cafe'],
          ]} />
          {links.length > 0 && (
            <div className="mt-5">
              <h3 className="label">Links in this message</h3>
              <ul className="space-y-2">
                {links.map(({ link, result }) => (
                  <li key={link} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-night px-3 py-2">
                    <span className="truncate font-mono text-xs">{link}</span>
                    <VerdictPill verdict={result.verdict} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      }
    />
  )
}

/* ---------------- FILE ---------------- */
const MAX_READ = 64 * 1024 * 1024
function FileTab() {
  const [result, setResult] = useState<ScanResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)
  const [hash, setHash] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const seq = useRef(0)

  const handle = useCallback(async (file: File) => {
    // Only the most recent file may update the screen: a slow, big file must not overwrite a newer result.
    const mine = ++seq.current
    setBusy(true)
    try {
      const buf = new Uint8Array(await file.slice(0, MAX_READ).arrayBuffer())
      const sha = file.size <= MAX_READ ? await sha256Hex(buf) : ''
      if (mine !== seq.current) return
      setHash(sha)
      let r = analyzeFile({ name: file.name, size: file.size, bytes: buf, sha256: sha || 'File too large to hash in browser (>64 MB)' })
      setResult(r)
      if (intelEnabled && sha) {
        r = mergeFindings(r, await lookupHash(sha))
        if (mine !== seq.current) return
        setResult(r)
      }
      report('file', file.name, r)
    } catch (e) {
      if (mine !== seq.current) return
      setHash('')
      setResult(buildResult('file', [{ id: 'read-error', severity: 'medium', title: "We couldn't read this file", detail: `Your browser could not open it (${String((e as Error)?.name ?? 'read error')}). It may have been moved, still downloading, or blocked. Treat it with care.` }], { advice: ['Make sure the file has finished downloading, then try again.', "Don't open files you can't verify."] }))
    } finally {
      if (mine === seq.current) setBusy(false)
    }
  }, [])

  const demo = async (name: string, bytes: number[] | string) => {
    const data = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : new Uint8Array(bytes)
    await handle(new File([data], name))
  }

  return (
    <Layout
      result={result}
      form={
        <Panel title="Check a file before you open it" hint="Drop a download or attachment. It's checked inside your browser and never uploaded.">
          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) handle(f) }}
            onClick={() => input.current?.click()}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click() } }}
            role="button"
            aria-busy={busy}
            tabIndex={0}
            className={`grid cursor-pointer place-items-center rounded-2xl border-2 border-dashed p-10 text-center transition ${drag ? 'border-teal bg-teal/10' : 'border-line hover:border-teal/50'}`}
          >
            <UploadCloud className="h-10 w-10 text-teal" />
            <p className="mt-3 font-semibold">{busy ? 'Checking…' : 'Drop a file here or click to choose'}</p>
            <p className="mt-1 text-xs text-fog">Stays on your device · SHA-256 computed locally</p>
          </div>
          <input ref={input} type="file" className="sr-only" tabIndex={-1} aria-label="Choose a file to check" onChange={(e) => { const f = e.target.files?.[0]; if (f) handle(f); e.target.value = '' }} />
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-fog">Try a sample:</span>
            <button type="button" className="rounded-full border border-line px-2.5 py-1 text-fog hover:border-teal/50 hover:text-teal" onClick={() => demo('Invoice_Nov2026.pdf.exe', [0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0])}>Invoice.pdf.exe</button>
            <button type="button" className="rounded-full border border-line px-2.5 py-1 text-fog hover:border-teal/50 hover:text-teal" onClick={() => demo('bank-statement.pdf', [0x4d, 0x5a, 0x90, 0, 3, 0])}>Fake PDF</button>
            <button type="button" className="rounded-full border border-line px-2.5 py-1 text-fog hover:border-teal/50 hover:text-teal" onClick={() => demo('salary_review.docm', 'PK\u0003\u0004')}>Macro doc</button>
            <button type="button" className="rounded-full border border-line px-2.5 py-1 text-fog hover:border-teal/50 hover:text-teal" onClick={() => demo('notes.pdf', '%PDF-1.7\n%âãÏÓ\n1 0 obj << /Type /Catalog >> endobj')}>Normal PDF</button>
          </div>
          {hash && (
            <a className="mt-4 inline-flex items-center gap-1.5 text-xs text-fog hover:text-teal" href={`https://www.virustotal.com/gui/file/${hash}`} target="_blank" rel="noreferrer noopener">
              <Download className="h-3.5 w-3.5 rotate-180" /> Look up this hash on VirusTotal (sends only the hash, not the file)
            </a>
          )}
        </Panel>
      }
    />
  )
}

/* ---------------- WALLET ---------------- */
const pad = (h: string) => h.replace(/^0x/, '').padStart(64, '0')
const DRAINER_APPROVE = '0x095ea7b3' + pad('0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0') + 'f'.repeat(64)
const NFT_ALL = '0xa22cb465' + pad('0x5b38da6a701c568545dcfcb03fcb875f56beddc4') + pad('0x1')
const PERMIT2 = JSON.stringify({ primaryType: 'PermitSingle', domain: { name: 'Permit2', verifyingContract: '0x000000000022D473030F116dDEE9F6B43aC78BA3' }, message: { details: { token: '0xdAC17F958D2ee523a2206206994597C13D831ec7', amount: '1461501637330902918203684832716283019655932542975', expiration: '1798761600', nonce: '0' }, spender: '0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0', sigDeadline: '1798761600' } }, null, 2)
const SAFE_APPROVE = JSON.stringify({ to: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', data: '0x095ea7b3' + pad('0x000000000022d473030f116ddee9f6b43ac78ba3') + pad('0x5f5e100'), value: '0x0' }, null, 2)

function WalletTab() {
  const [req, setReq] = useState('')
  const [dapp, setDapp] = useState('')
  const [addr, setAddr] = useState('')
  const [result, setResult] = useState<ScanResult | null>(null)
  const run = (r = req, d = dapp) => {
    if (!r.trim() && !d.trim()) return
    setReq(r); setDapp(d)
    const res = checkWallet({ request: r, dappUrl: d, userAddress: addr || undefined })
    setResult(res)
    report('wallet', (d ? d + ' · ' : '') + r, res)
  }
  return (
    <Layout
      result={result}
      form={
        <Panel title="Check a wallet request before you sign" hint="Paste the transaction data (0x…), the JSON your wallet shows, a signature request, or just describe what the site is asking.">
          <label htmlFor="dapp" className="label">Site asking you to sign</label>
          <input id="dapp" className="input mb-3 font-mono" placeholder="https://app.example.xyz" value={dapp} onChange={(e) => setDapp(e.target.value)} spellCheck={false} />
          <label htmlFor="req" className="label">Transaction / signature request</label>
          <textarea id="req" rows={7} className="input font-mono text-xs" placeholder="0x095ea7b3…  or  { &quot;to&quot;: …, &quot;data&quot;: … }  or  “site says sign to claim my airdrop”" value={req} onChange={(e) => setReq(e.target.value)} spellCheck={false} />
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-fog hover:text-snow">Optional: your wallet address (to spot transfers out of it)</summary>
            <input className="input mt-2 font-mono text-xs" placeholder="0x…" value={addr} onChange={(e) => setAddr(e.target.value)} spellCheck={false} />
          </details>
          <button className="btn-primary mt-3 w-full" type="button" onClick={() => run()}>Check request</button>
          <Examples onPick={(v) => { const [d, r] = v.split('|||'); run(r, d) }} items={[
            ['Unlimited approve', 'https://mantle-airdrop.xyz/claim|||' + DRAINER_APPROVE],
            ['Approve all NFTs', 'https://opensea-mint.io|||' + NFT_ALL],
            ['Permit2 signature', '|||' + PERMIT2],
            ['Normal swap approval', 'https://app.uniswap.org|||' + SAFE_APPROVE],
          ]} />
          <p className="mt-4 rounded-xl border border-danger/30 bg-danger/5 p-3 text-xs text-fog">
            <strong className="text-danger">Never paste your recovery phrase or private key</strong>, here or anywhere. If you do by accident, STANDBY warns you and won’t save it.
          </p>
        </Panel>
      }
    />
  )
}

/* ---------------- NETWORK ---------------- */
type NavConn = { type?: string; effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean }
function snapshot(): NetworkSnapshot {
  const c = (navigator as Navigator & { connection?: NavConn }).connection
  return {
    online: navigator.onLine,
    protocol: location.protocol,
    isSecureContext: window.isSecureContext,
    hostname: location.hostname,
    connection: c ? { type: c.type, effectiveType: c.effectiveType, downlink: c.downlink, rtt: c.rtt, saveData: c.saveData } : null,
  }
}
const SHORT_Q: Record<keyof WifiAnswers, string> = { publicWifi: 'Public Wi-Fi', noPassword: 'No password', captivePortalAsked: 'Portal wanted info', duplicateName: 'Duplicate name', certWarning: 'Cert warnings', sensitiveTask: 'Banking/wallet', vpnOn: 'VPN' }
function NetworkTab() {
  const [answers, setAnswers] = useState<WifiAnswers>({})
  const [result, setResult] = useState<ScanResult | null>(null)
  const run = () => {
    const r = checkNetwork(snapshot(), answers)
    setResult(r)
    const said = WIFI_QUESTIONS.filter((q) => answers[q.key] !== undefined).map((q) => `${SHORT_Q[q.key]}: ${answers[q.key] ? 'yes' : 'no'}`)
    report('network', said.join(', ') || 'Connection check', r)
  }
  return (
    <Layout
      result={result}
      form={
        <Panel title="Check your connection" hint="We read what your browser allows, then a 30-second checklist covers what it can’t see.">
          <ul className="space-y-2">
            {WIFI_QUESTIONS.map(({ key, q }) => (
              <li key={key} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-night px-3 py-2.5">
                <span className="text-sm">{q}</span>
                <div className="flex shrink-0 gap-1" role="group" aria-label={q}>
                  {(['Yes', 'No'] as const).map((opt) => {
                    const val = opt === 'Yes'
                    const on = answers[key] === val
                    return (
                      <button key={opt} type="button" aria-pressed={on} onClick={() => setAnswers((a) => ({ ...a, [key]: val }))}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold ${on ? 'bg-teal text-ink' : 'border border-line text-fog hover:text-snow'}`}>{opt}</button>
                    )
                  })}
                </div>
              </li>
            ))}
          </ul>
          <button className="btn-primary mt-4 w-full" type="button" onClick={run}>Check my connection</button>
          <p className="mt-4 text-xs leading-relaxed text-fog">
            Honest limits: websites can’t see your Wi-Fi name, whether it’s encrypted, or other devices on it. Connection type is only shared by some browsers (mostly Chrome on Android). The STANDBY mobile app on the roadmap can check these directly.
          </p>
        </Panel>
      }
    />
  )
}

/* ---------------- HISTORY ---------------- */
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
function HistoryTab() {
  const [items, setItems] = useState<HistoryEntry[]>(getHistory())
  useEffect(() => {
    const h = () => setItems(getHistory())
    window.addEventListener('standby:history', h)
    return () => window.removeEventListener('standby:history', h)
  }, [])
  const counts = { safe: 0, caution: 0, danger: 0 }
  items.forEach((i) => counts[i.verdict]++)
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <Stat label="Scans" value={items.length} />
        <Stat label="Dangers caught" value={counts.danger} tone="text-danger" />
        <Stat label="Cautions" value={counts.caution} tone="text-warn" />
        <Stat label="Looked safe" value={counts.safe} tone="text-safe" />
      </div>
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="font-bold">Recent activity</h2>
          <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => { if (confirm('Clear all scan history on this device?')) clearHistory() }} disabled={!items.length}>
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </button>
        </div>
        {items.length === 0 ? (
          <p className="p-8 text-center text-fog">No scans yet. Your history stays on this device only.</p>
        ) : (
          <ul className="divide-y divide-line">
            {items.map((i) => (
              <li key={i.id} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:gap-4">
                <span className="w-36 shrink-0 text-xs text-fog">{new Date(i.at).toLocaleString()}</span>
                <span className="w-20 shrink-0 text-xs font-semibold uppercase tracking-wider text-fog">{i.kind}</span>
                <span className="min-w-0 flex-1 truncate font-mono text-xs">{i.input}</span>
                <span className="hidden min-w-0 flex-1 truncate text-sm text-fog lg:block">{cap(i.summary.replace(/^[^:]+:\s*/, ''))}</span>
                <span className="flex w-32 shrink-0 sm:justify-end"><VerdictPill verdict={i.verdict} /></span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-xs text-fog">Recovery phrases and private keys are automatically hidden before anything is saved.</p>
    </div>
  )
}

function Stat({ label, value, tone = 'text-snow' }: { label: string; value: number; tone?: string }) {
  return (
    <div className="card p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-fog">{label}</p>
      <p className={`mt-1 text-3xl font-extrabold ${tone}`}>{value}</p>
    </div>
  )
}
