import { Cpu, ExternalLink, Link2, Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { FLAGS, POLICY_LABEL, isRehearsalRpc, type PolicyOutcome } from '../tapeout'

const PILL: Record<string, string> = {
  safe: 'border-safe/60 text-safe',
  warn: 'border-warn/60 text-warn',
  block: 'border-danger/70 text-danger',
}

export function TapeoutBadge({ outcome }: { outcome: PolicyOutcome | null }) {
  if (!outcome) {
    return <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs text-fog"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Checking policy…</span>
  }
  if (outcome.source === 'onchain') {
    return (
      <span data-testid="tapeout-badge" data-state="onchain" className="inline-flex items-center gap-1.5 rounded-full border border-teal/60 bg-teal/10 px-2.5 py-1 text-xs font-semibold text-teal">
        <Link2 className="h-3.5 w-3.5" /> Verified on TapeOut / X Layer{isRehearsalRpc() && <span className="ml-1 rounded bg-warn/20 px-1 text-[10px] text-warn" title="Local rehearsal RPC: the tape-out is simulated on real X Layer state">REHEARSAL</span>}
      </span>
    )
  }
  return (
    <span data-testid="tapeout-badge" data-state="simulated" title={outcome.note} className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-fog/50 px-2.5 py-1 text-xs font-semibold text-fog">
      <Cpu className="h-3.5 w-3.5" /> TapeOut policy: simulated (not yet on-chain)
    </span>
  )
}

export function PolicyPanel({ outcome }: { outcome: PolicyOutcome | null }) {
  const raised = new Set(outcome?.flags.reasons.map((r) => r.flag.index) ?? [])
  return (
    <div className="border-t border-line/70 bg-ink/30 px-5 py-4 sm:px-6" aria-label="On-chain policy verdict">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="label !mb-0 mr-1">Policy circuit</h3>
        <TapeoutBadge outcome={outcome} />
        {outcome && (
          <span className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold ${PILL[outcome.verdict]}`}>{POLICY_LABEL[outcome.verdict]}</span>
        )}
        <Link to="/tapeout" className="ml-auto text-xs text-fog hover:text-teal">How this works</Link>
      </div>
      {outcome && (
        <>
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Risk flags sent to the circuit">
            {FLAGS.map((f) => (
              <li key={f.key} title={f.plain}
                className={`rounded-md border px-2 py-0.5 text-[11px] ${raised.has(f.index) ? (f.critical ? 'border-danger/60 bg-danger/10 text-danger' : 'border-warn/60 bg-warn/10 text-warn') : 'border-line text-fog/50'}`}>
                {f.label}
              </li>
            ))}
          </ul>
          <p className="mt-2.5 font-mono text-[11px] text-fog/80">
            eval(flags {outcome.inputHex}) → {outcome.outputHex}
            {outcome.source === 'onchain' && outcome.circuitId && <> · circuit #{outcome.circuitId}{outcome.ms != null && <> · {outcome.ms} ms</>}</>}
          </p>
          {outcome.source === 'onchain' ? (
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
              {outcome.explorerUrl && <a className="inline-flex items-center gap-1 text-teal hover:underline" href={outcome.explorerUrl} target="_blank" rel="noreferrer">Processor on OKLink <ExternalLink className="h-3 w-3" /></a>}
              {outcome.txUrl && <a className="inline-flex items-center gap-1 text-teal hover:underline" href={outcome.txUrl} target="_blank" rel="noreferrer">Tape-out transaction <ExternalLink className="h-3 w-3" /></a>}
              <span className="text-fog/70">Only these 8 yes/no flags were sent. Your link, message or file never left your device.</span>
            </p>
          ) : (
            <p className="mt-1 text-xs text-fog/70">{outcome.note} Only 8 yes/no flags are ever sent, never your content.</p>
          )}
        </>
      )}
    </div>
  )
}
