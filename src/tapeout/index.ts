import type { ScanResult, Verdict } from '../engine/types'
import { TAPEOUT, XLAYER, explorerAddress, explorerTx, onChainConfigured } from './config.ts'
import { extractFlags, type FlagVector } from './flags.ts'
import { decodeNetlist, packBits, simulate, toHex } from './netlist.ts'
import { N_IN, N_OUT, referencePolicy, simulatePolicy, verdictFromOutputByte, verdictFromOutputs, type PolicyVerdict } from './policy.ts'

export * from './policy.ts'
export { extractFlags, flagForFinding } from './flags.ts'
export { TAPEOUT, XLAYER, isRehearsalRpc, onChainConfigured } from './config.ts'

export type PolicySource = 'onchain' | 'simulated'

export interface PolicyOutcome {
  verdict: PolicyVerdict
  source: PolicySource
  flags: FlagVector
  inputHex: string
  outputHex: string
  /** Why we fell back to simulation (not configured, RPC down, circuit mismatch). */
  note?: string
  processor?: string
  circuitId?: string
  explorerUrl?: string
  txUrl?: string
  /** Set when the on-chain netlist was checked gate-for-gate against STANDBY's published policy. */
  circuitVerified?: boolean
  ms?: number
}

/** One short line for the UI: viem errors carry multi-line details (URL, request body) we don't want on screen. */
export function shortError(e: unknown, max = 100): string {
  const err = e as { shortMessage?: string; message?: string } | null
  const msg = String(err?.shortMessage ?? err?.message ?? e ?? 'unknown error')
  const line = msg.split('\n').map((l) => l.trim()).find(Boolean) ?? 'unknown error'
  return line.replace(/[.\s]+$/, '').slice(0, max)
}

const cache = new Map<number, PolicyOutcome>()
let circuitCheck: Promise<{ ok: boolean; why?: string }> | null = null

/** One-time check that the configured circuit really is the STANDBY policy (all 256 inputs). */
function verifyCircuit(): Promise<{ ok: boolean; why?: string }> {
  if (!circuitCheck) {
    circuitCheck = (async () => {
      const p = TAPEOUT.processor!, id = TAPEOUT.circuitId!
      const { circuitInfo, netlistOnChain } = await import('./xlayer.ts') // viem is only loaded in on-chain mode
      const info = await circuitInfo(p, id)
      if (info.nIn !== N_IN || info.nOut !== N_OUT || info.nState !== 0) return { ok: false, why: `circuit #${id} has ${info.nIn} inputs / ${info.nOut} outputs / ${info.nState} latches; expected ${N_IN}/${N_OUT}/0` }
      const net = decodeNetlist(await netlistOnChain(p, id), N_IN, N_OUT)
      for (let x = 0; x < 256; x++) {
        const bits = Array.from({ length: N_IN }, (_, i) => (x >> i) & 1)
        if (verdictFromOutputs(simulate(net, bits)) !== referencePolicy(bits)) return { ok: false, why: `on-chain circuit disagrees with the STANDBY policy for input 0x${x.toString(16)}` }
      }
      return { ok: true }
    })().catch((e) => {
      circuitCheck = null // allow a retry later
      return { ok: false, why: `could not read the circuit: ${shortError(e)}` }
    })
  }
  return circuitCheck
}

/** Longest we let the on-chain path delay an alert (and its voice warning) before falling back to local gates. */
export const POLICY_DEADLINE_MS = 6000

export function withDeadline<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`no answer within ${Math.round(ms / 100) / 10}s`)), ms)
    p.then((v) => { clearTimeout(t); resolve(v) }, (e) => { clearTimeout(t); reject(e) })
  })
}

/**
 * Defence in depth: only accept an eval() answer that is well-formed (1 byte, only ALERT/BLOCK bits, never the
 * impossible 0x02) and identical to the published gates. A broken or lying RPC can then never produce a
 * "Verified" badge with a different verdict.
 */
export function checkOnchainAnswer(out: Uint8Array, expectedOutputByte: number): { ok: true } | { ok: false; why: string } {
  if (out.length !== 1) return { ok: false, why: `eval() returned ${out.length} bytes, expected 1` }
  const b = out[0]
  if ((b & ~0b11) !== 0 || b === 0b10) return { ok: false, why: `eval() returned an invalid output 0x${b.toString(16).padStart(2, '0')}` }
  if (b !== expectedOutputByte) return { ok: false, why: `eval() answered 0x${b.toString(16).padStart(2, '0')} but the published gates give 0x${expectedOutputByte.toString(16).padStart(2, '0')}` }
  return { ok: true }
}

/** Start loading viem and checking the circuit early (e.g. when the scanner opens) so the first alert isn't slowed down. */
export function warmUpPolicy(): void {
  if (onChainConfigured()) void verifyCircuit()
}

export async function evaluateFlags(flags: FlagVector): Promise<PolicyOutcome> {
  const inputByte = packBits(flags.bits)[0]
  const hit = cache.get(inputByte)
  if (hit) return { ...hit, flags }
  const sim = simulatePolicy(flags.bits)
  const base: PolicyOutcome = {
    verdict: sim.verdict,
    source: 'simulated',
    flags,
    inputHex: toHex(Uint8Array.of(inputByte)),
    outputHex: toHex(Uint8Array.of(sim.outputByte)),
  }
  if (!onChainConfigured()) return { ...base, note: 'No TapeOut circuit configured yet, so STANDBY ran the exact same gates locally.' }
  const t0 = performance.now()
  try {
    return await withDeadline((async (): Promise<PolicyOutcome> => {
      const check = await verifyCircuit()
      if (!check.ok) return { ...base, note: `Fell back to local simulation: ${check.why}.` }
      const { evalOnChain } = await import('./xlayer.ts')
      const out = await evalOnChain(TAPEOUT.processor!, TAPEOUT.circuitId!, Uint8Array.of(inputByte))
      const answer = checkOnchainAnswer(out, sim.outputByte)
      if (!answer.ok) return { ...base, note: `Fell back to local simulation: ${answer.why}.` }
      const outcome: PolicyOutcome = {
        verdict: verdictFromOutputByte(out[0]),
        source: 'onchain',
        flags,
        inputHex: base.inputHex,
        outputHex: toHex(out),
        processor: TAPEOUT.processor!,
        circuitId: TAPEOUT.circuitId!.toString(),
        explorerUrl: explorerAddress(TAPEOUT.processor!),
        txUrl: TAPEOUT.tapeoutTx ? explorerTx(TAPEOUT.tapeoutTx) : undefined,
        circuitVerified: true,
        ms: Math.round(performance.now() - t0),
      }
      cache.set(inputByte, outcome)
      return outcome
    })(), POLICY_DEADLINE_MS)
  } catch (e) {
    return { ...base, note: `X Layer RPC unavailable (${shortError(e, 80)}), so STANDBY simulated the gates locally.` }
  }
}

export function evaluatePolicy(result: Pick<ScanResult, 'findings'>): Promise<PolicyOutcome> {
  return evaluateFlags(extractFlags(result))
}

const RANK: Record<Verdict, number> = { safe: 0, caution: 1, danger: 2 }
export const policyAsVerdict = (v: PolicyVerdict): Verdict => (v === 'block' ? 'danger' : v === 'warn' ? 'caution' : 'safe')
/** Final verdict = the stricter of the on-device score and the on-chain policy. */
export function combinedVerdict(engine: Verdict, policy?: PolicyVerdict): Verdict {
  if (!policy) return engine
  const p = policyAsVerdict(policy)
  return RANK[p] > RANK[engine] ? p : engine
}

export const POLICY_LABEL: Record<PolicyVerdict, string> = { safe: 'SAFE', warn: 'WARN', block: 'BLOCK' }
export const chainLabel = `TapeOut / ${XLAYER.name}`
