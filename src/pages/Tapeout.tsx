import { Cpu, Download, ExternalLink, Link2, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { TapeoutBadge } from '../components/PolicyPanel'
import {
  FLAGS, POLICY_LABEL, TAPEOUT, XLAYER, blif, buildPolicyCircuit, canvasJson, evaluateFlags, onChainConfigured, type PolicyOutcome,
} from '../tapeout'
import { toHex } from '../tapeout/netlist'
import { MonoWrap } from '../components/MonoWrap'

const PRESETS: [string, number[]][] = [
  ['Clean link', []],
  ['http page only', [5]],
  ['Shortened http link', [5, 7]],
  ['“Claim your airdrop” + unknown contract', [4, 6]],
  ['Asks for recovery phrase', [1]],
  ['Unlimited approval', [2, 4]],
  ['invoice.pdf.exe', [3]],
]

function download(name: string, text: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function Tapeout() {
  const circuit = useMemo(() => buildPolicyCircuit(), [])
  const [bits, setBits] = useState<number[]>(() => new Array(8).fill(0))
  const [res, setRes] = useState<{ for: number[]; o: PolicyOutcome } | null>(null)
  const outcome = res && res.for === bits ? res.o : null
  useEffect(() => { window.scrollTo(0, 0) }, [])
  useEffect(() => {
    let live = true
    const reasons = bits.flatMap((b, i) => (b ? [{ flag: FLAGS[i], findings: [] }] : []))
    evaluateFlags({ bits, reasons }).then((o) => { if (live) setRes({ for: bits, o }) })
    return () => { live = false }
  }, [bits])
  const toggle = (i: number) => setBits((b) => b.map((v, k) => (k === i ? 1 - v : v)))
  const hex = toHex(circuit.bytes)

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <p className="mb-5 inline-flex items-center gap-2 border-b border-teal pb-1 text-xs font-semibold uppercase tracking-[0.18em] text-snow">
        <Link2 className="h-3.5 w-3.5" /> TapeOut · X Layer (chain 196)
      </p>
      <h1 className="text-4xl font-bold sm:text-6xl">How STANDBY uses TapeOut</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-fog">
        STANDBY’s scanners run on your device. The last step, turning warning signs into <b className="text-safe">safe</b>, <b className="text-warn">warn</b> or <b className="text-danger">block</b>, is a public logic circuit made of {circuit.gateCount} NAND gates, {onChainConfigured() ? 'taped out' : 'built to be taped out'} on X Layer with TapeOut. Anyone can run it for free and get the same answer STANDBY shows you.
      </p>

      <section className="mt-10 grid gap-4 grid-cols-1 md:grid-cols-3">
        {[
          ['Private by design', 'Only 8 yes/no flags are sent. Never the link, message, file or wallet address you checked.'],
          ['Tamper-evident', 'A taped-out circuit can’t be edited. If STANDBY ever changed its rules, it would need a new circuit, in public.'],
          ['Free to check', 'eval() is a read-only call: no wallet, no gas, no transaction. STANDBY also checks the on-chain netlist matches the published rules before trusting it.'],
        ].map(([t, d]) => (
          <div key={t} className="card p-5"><ShieldCheck className="h-6 w-6 text-snow" /><p className="mt-3 font-bold">{t}</p><p className="mt-1 text-sm text-fog">{d}</p></div>
        ))}
      </section>

      {/* PLAYGROUND */}
      <section className="card theme-inverse mt-10 p-5 sm:p-7" aria-labelledby="play-h">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="play-h" className="text-xl font-bold">Try the circuit</h2>
          <TapeoutBadge outcome={outcome} />
          {outcome && <span className={`rounded-full border px-3 py-0.5 font-mono text-sm font-bold ${outcome.verdict === 'block' ? 'border-danger/70 text-danger' : outcome.verdict === 'warn' ? 'border-warn/60 text-warn' : 'border-safe/60 text-safe'}`} data-testid="play-verdict">{POLICY_LABEL[outcome.verdict]}</span>}
        </div>
        <p className="mt-1 text-sm text-fog">Switch flags on and off. {onChainConfigured() ? 'Each change calls eval() on X Layer.' : 'Until the circuit is taped out, the same gates run in your browser.'}</p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          {PRESETS.map(([label, on]) => (
            <button key={label} type="button" className="rounded-full border border-line px-2.5 py-1 text-fog hover:border-teal hover:text-snow"
              onClick={() => setBits(Array.from({ length: 8 }, (_, i) => (on.includes(i) ? 1 : 0)))}>{label}</button>
          ))}
        </div>
        <div className="mt-4 grid gap-2 grid-cols-1 sm:grid-cols-2">
          {FLAGS.map((f) => (
            <label key={f.key} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${bits[f.index] ? (f.critical ? 'border-danger/60 bg-danger/10' : 'border-warn/60 bg-warn/10') : 'border-line hover:border-teal'}`}>
              <input type="checkbox" className="mt-1 accent-teal" checked={!!bits[f.index]} onChange={() => toggle(f.index)} />
              <span>
                <span className="font-semibold">{f.label}</span>
                <span className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${f.critical ? 'bg-danger/10 text-danger' : 'bg-warn/10 text-warn'}`}>{f.critical ? 'critical' : 'minor'}</span>
                <span className="block text-xs text-fog">bit {f.index} · {f.plain}</span>
              </span>
            </label>
          ))}
        </div>
        {outcome && <p className="mt-3 font-mono text-xs text-fog">eval({outcome.circuitId ? `#${outcome.circuitId}, ` : ''}{outcome.inputHex}) → {outcome.outputHex}{outcome.note ? ` · ${outcome.note}` : ''}</p>}
      </section>

      {/* RULES */}
      <section className="mt-10 grid gap-6 grid-cols-1 md:grid-cols-2">
        <div className="card p-5 sm:p-6">
          <h2 className="text-xl font-bold">The rules, in plain words</h2>
          <ul className="mt-3 space-y-2 text-sm text-snow/90">
            <li><b className="text-danger">BLOCK</b> if any critical flag is on (fake site, asks for secrets, hands over funds, hidden code),</li>
            <li className="pl-4 text-fog">or an unknown spender comes with pressure or bait (the classic “claim your airdrop” drainer),</li>
            <li className="pl-4 text-fog">or 3 or more minor warning signs stack up.</li>
            <li><b className="text-warn">WARN</b> if at least one minor flag is on.</li>
            <li><b className="text-safe">SAFE</b> if no flag is on.</li>
          </ul>
          <p className="mt-4 text-xs text-fog">STANDBY always shows the stricter of its on-device score and the circuit’s verdict.</p>
        </div>
        <div className="card p-5 sm:p-6">
          <h2 className="text-xl font-bold">The circuit</h2>
          <dl className="mt-3 space-y-2 text-sm">
            {([
              ['Gates', `${circuit.gateCount} NAND, no latches`],
              ['Pins', '8 in, 2 out (out0 = alert, out1 = block)'],
              ['Output byte', '0x00 safe · 0x01 warn · 0x03 block'],
              ['Netlist', `${circuit.bytes.length} bytes`],
              ['Network', `${XLAYER.name}, chain ${XLAYER.chainId}`],
            ] as [string, string][]).map(([k, v]) => (
              <div key={k}>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-fog">{k}</dt>
                <dd className={k === 'Output byte' ? 'font-mono text-xs' : ''}>{v}</dd>
              </div>
            ))}
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-fog">Processor</dt>
              <dd className="min-w-0 font-mono text-xs">
                {TAPEOUT.processor ? (
                  <a className="inline-flex max-w-full items-center gap-1 text-snow underline underline-offset-2" href={`${XLAYER.explorer}/address/${TAPEOUT.processor}`} target="_blank" rel="noreferrer">
                    <MonoWrap text={TAPEOUT.processor} />
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ) : 'not taped out yet'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-fog">Circuit ID</dt>
              <dd className="font-mono">{TAPEOUT.circuitId !== null ? `#${TAPEOUT.circuitId}` : '–'}</dd>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => download('standby-policy.tapeout-canvas.json', canvasJson())}><Download className="h-3.5 w-3.5" /> Canvas file</button>
            <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => download('standby-policy.blif', blif(), 'text/plain')}><Download className="h-3.5 w-3.5" /> BLIF</button>
            <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => download('standby-policy.netlist.hex', hex + '\n', 'text/plain')}><Download className="h-3.5 w-3.5" /> Netlist hex</button>
          </div>
        </div>
      </section>

      <details className="card mt-6 p-5 sm:p-6">
        <summary className="cursor-pointer font-bold"><Cpu className="mr-2 inline h-4 w-4" />All {circuit.gateCount} gates</summary>
        <ol className="mt-3 grid gap-x-6 gap-y-1 font-mono text-xs text-fog sm:grid-cols-2">
          {circuit.gates.map((g) => (
            <li key={g.out}><span className="text-snow">s{g.out}</span> = NAND(s{g.a}, s{g.b}) <span className="text-fog">// {g.name}</span></li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-fog">Signals: s0 = 0, s1 = 1, s2–s9 = flag bits 0–7. The last two signals are the outputs.</p>
        <p className="mono-wrap mt-2 font-mono text-[10px] leading-5 text-fog"><MonoWrap text={hex} /></p>
      </details>

      <p className="mt-10 text-sm text-fog">
        TapeOut is an open protocol where logic circuits built from NAND gates are stored on-chain as NFTs and can be evaluated by anyone. <a className="font-semibold text-snow underline underline-offset-2" href="https://www.tapeout.net/" target="_blank" rel="noreferrer">tapeout.net</a> · <a className="font-semibold text-snow underline underline-offset-2" href="https://github.com/TapeOutProtocol/TapeKit" target="_blank" rel="noreferrer">TapeKit</a> · <Link className="font-semibold text-snow underline underline-offset-2" to="/scan/wallet">Try a wallet check</Link>
      </p>
    </main>
  )
}
