import { AlertTriangle, CheckCircle2, Info, OctagonAlert, Volume2 } from 'lucide-react'
import { useEffect } from 'react'
import type { ScanResult, Severity, Verdict } from '../engine'
import { combinedVerdict } from '../tapeout'
import { usePolicy } from '../lib/usePolicy'
import { speakResult } from '../lib/voice'
import { PolicyPanel } from './PolicyPanel'
import { MonoWrap, WrapText } from './MonoWrap'

const VERDICT_STYLE: Record<Verdict, { label: string; ring: string; bg: string; text: string; bar: string; Icon: typeof CheckCircle2 }> = {
  safe: { label: 'Looks safe', ring: 'border-safe/50', bg: 'from-safe/15', text: 'text-safe', bar: 'bg-safe', Icon: CheckCircle2 },
  caution: { label: 'Caution', ring: 'border-warn/60', bg: 'from-warn/15', text: 'text-warn', bar: 'bg-warn', Icon: AlertTriangle },
  danger: { label: 'Danger', ring: 'border-danger/70', bg: 'from-danger/20', text: 'text-danger', bar: 'bg-danger', Icon: OctagonAlert },
}

const SEV: Record<Severity, { dot: string; label: string }> = {
  critical: { dot: 'bg-danger', label: 'Critical' },
  high: { dot: 'bg-danger', label: 'High' },
  medium: { dot: 'bg-warn', label: 'Medium' },
  low: { dot: 'bg-warn/60', label: 'Low' },
  info: { dot: 'bg-fog', label: 'Note' },
}

export function VerdictPill({ verdict }: { verdict: Verdict }) {
  const s = VERDICT_STYLE[verdict]
  return <span className={`inline-flex items-center gap-1.5 rounded-full border ${s.ring} px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ${s.text}`}><s.Icon className="h-3.5 w-3.5" />{s.label}</span>
}

export function AlertCard({ result, children, speak = true }: { result: ScanResult; children?: React.ReactNode; speak?: boolean }) {
  const policy = usePolicy(result)
  const verdict = combinedVerdict(result.verdict, policy?.verdict)
  const escalated = verdict !== result.verdict
  const s = VERDICT_STYLE[verdict]
  const stripped = result.summary.replace(/^(Danger|Caution|Looks safe|Looks OK):\s*/i, '')
  const topFlag = policy?.flags.reasons[0]?.flag.label
  const headline = escalated
    ? `STANDBY's policy circuit ${verdict === 'danger' ? 'blocks' : 'flags'} this: ${topFlag ? topFlag.toLowerCase() : 'risk signals combined'}.`
    : stripped.charAt(0).toUpperCase() + stripped.slice(1)
  const spoken = escalated ? { ...result, verdict, summary: `${verdict === 'danger' ? 'Danger' : 'Caution'}: ${headline}` } : result
  useEffect(() => {
    if (!speak || !policy) return
    const t = setTimeout(() => speakResult(spoken, policy), 150)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [policy, speak])
  return (
    <section role="alert" aria-live="assertive" className={`rise overflow-hidden rounded-2xl border-2 ${s.ring} bg-gradient-to-b ${s.bg} to-panel to-60%`} data-verdict={verdict} data-policy={policy?.verdict ?? 'pending'} data-policy-source={policy?.source ?? 'pending'}>
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:p-6">
        <div className={`relative grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-ink/60 ${s.text}`}>
          {verdict === 'danger' && <span className="pulse-ring absolute inset-0 rounded-2xl border-2 border-danger" />}
          <s.Icon className="h-9 w-9" strokeWidth={2.2} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <p className={`text-2xl font-bold tracking-tight sm:text-3xl ${s.text}`}>{s.label === 'Looks safe' ? 'Looks safe' : s.label}</p>
            <span className="rounded-full bg-ink/60 px-2.5 py-0.5 font-mono text-xs text-fog">risk {result.score}/100</span>
            <button type="button" onClick={() => speakResult(spoken, policy)} className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-fog hover:text-snow" title="Read the verdict aloud">
              <Volume2 className="h-4 w-4" /> Replay voice
            </button>
          </div>
          <p className="mt-1.5 text-lg font-medium text-snow">{headline}</p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-ink/70" aria-hidden="true">
            <div className={`h-full ${s.bar} transition-all duration-700`} style={{ width: `${Math.max(4, result.score)}%` }} />
          </div>
        </div>
      </div>

      <PolicyPanel outcome={policy} />

      {result.findings.length > 0 && (
        <div className="border-t border-line/70 px-5 py-4 sm:px-6">
          <h3 className="label">Why</h3>
          <ul className="space-y-3">
            {result.findings.map((f) => (
              <li key={f.id} className="flex gap-3">
                <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${SEV[f.severity].dot}`} title={SEV[f.severity].label} />
                <div>
                  <p className="font-semibold text-snow">
                    {<WrapText text={f.title} />} <span className="ml-1 text-[10px] font-bold uppercase tracking-wider text-fog">{SEV[f.severity].label}</span>
                  </p>
                  <p className="text-sm leading-relaxed text-fog">{<WrapText text={f.detail} />}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 border-t border-line/70 px-5 py-4 sm:px-6 md:grid-cols-[1fr_1.25fr]">
        <div>
          <h3 className="label">What to do</h3>
          <ul className="space-y-1.5 text-sm text-snow/90">
            {result.advice.map((a) => (
              <li key={a} className="flex gap-2"><span className="text-teal">→</span>{a}</li>
            ))}
          </ul>
        </div>
        {result.details && Object.keys(result.details).length > 0 && (
          <div>
            <h3 className="label">Details</h3>
            <dl className="space-y-3 text-sm">
              {Object.entries(result.details).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-fog">{k}</dt>
                  <dd className="mt-0.5 whitespace-pre-line font-mono text-xs leading-5 text-snow"><MonoWrap text={v} /></dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
      {children}
      <p className="flex items-center gap-2 border-t border-line/70 px-5 py-3 text-xs text-fog sm:px-6">
        <Info className="h-3.5 w-3.5" /> Heuristic check on your device plus a public TapeOut policy circuit. A "safe" result lowers risk but is never a guarantee.
      </p>
    </section>
  )
}
