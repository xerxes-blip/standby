import { NetlistBuilder, decodeNetlist, simulate, packBits, unpackBits, type DecodedNetlist } from './netlist.ts'

/**
 * STANDBY risk policy v1, as a pure NAND circuit for TapeOut.
 *
 * 8 inputs (bit i of the single input byte), 2 outputs (bit 0 = ALERT, bit 1 = BLOCK).
 *   output byte 0x00 = SAFE, 0x01 = WARN, 0x03 = BLOCK   (0x02 can never happen)
 *
 * Rules
 *   BLOCK if any critical flag (0-3) is set
 *         or UNKNOWN_PARTY and PRESSURE together (the classic "claim your airdrop" drainer)
 *         or 3 or more of the 4 minor flags (4-7) are set
 *   WARN  if not BLOCK and at least one minor flag is set
 *   SAFE  otherwise
 */

export type PolicyVerdict = 'safe' | 'warn' | 'block'

export interface FlagDef { index: number; key: string; label: string; plain: string; critical: boolean }

export const FLAGS: FlagDef[] = [
  { index: 0, key: 'IMPERSONATION', label: 'Fake or known-bad site', plain: 'pretends to be a brand or is on a threat list', critical: true },
  { index: 1, key: 'SECRET_REQUEST', label: 'Asks for secrets', plain: 'asks for a recovery phrase, private key, password or one-time code', critical: true },
  { index: 2, key: 'ASSET_DRAIN', label: 'Hands over your funds', plain: 'unlimited approval, approve-all, permit or blind signature', critical: true },
  { index: 3, key: 'MALWARE', label: 'Could run hidden code', plain: 'executable, macro, disguised file type or code-running link', critical: true },
  { index: 4, key: 'UNKNOWN_PARTY', label: 'Unknown spender or contract', plain: 'sends to or authorises an address STANDBY does not recognise', critical: false },
  { index: 5, key: 'INSECURE', label: 'Insecure connection', plain: 'http, raw IP address, open or spoofed Wi-Fi, certificate warning', critical: false },
  { index: 6, key: 'PRESSURE', label: 'Pressure or bait', plain: 'urgency, prizes, giveaways, investment or payment pressure', critical: false },
  { index: 7, key: 'DISGUISE', label: 'Disguised destination', plain: 'shortened or cluttered link, odd ending, free hosting, risky attachment type', critical: false },
]

export const N_IN = 8
export const N_OUT = 2

/** The rules above written as ordinary code. The gate netlist must match this for all 256 inputs. */
export function referencePolicy(flags: ArrayLike<number>): PolicyVerdict {
  const f = (i: number) => (flags[i] ? 1 : 0)
  const critical = f(0) | f(1) | f(2) | f(3)
  const minors = f(4) + f(5) + f(6) + f(7)
  const combo = f(4) & f(6)
  if (critical || combo || minors >= 3) return 'block'
  if (minors >= 1) return 'warn'
  return 'safe'
}

export function verdictFromOutputs(out: ArrayLike<number>): PolicyVerdict {
  if (out[1]) return 'block'
  if (out[0]) return 'warn'
  return 'safe'
}

export function verdictFromOutputByte(byte: number): PolicyVerdict {
  return verdictFromOutputs(unpackBits([byte], N_OUT))
}

/**
 * Hand-optimised 28-NAND implementation. Outputs are the last two signals: ALERT then BLOCK.
 *   C = s0|s1|s2|s3        A = a|b|c|d (a=UNKNOWN_PARTY b=INSECURE c=PRESSURE d=DISGUISE)
 *   T = a·c + b·d·(a|c)    (== a·c or at least 3 of 4 minors)
 *   ALERT = C | A          BLOCK = C | T
 */
export function buildPolicyCircuit() {
  const B = new NetlistBuilder(N_IN)
  const [s0, s1, s2, s3, a, b, c, d] = Array.from({ length: N_IN }, (_, i) => B.input(i))
  const ns0 = B.not(s0, '!IMPERSONATION'), ns1 = B.not(s1, '!SECRET_REQUEST')
  const ns2 = B.not(s2, '!ASSET_DRAIN'), ns3 = B.not(s3, '!MALWARE')
  const P = B.nand(ns0, ns1, 'P = s0|s1'), Q = B.nand(ns2, ns3, 'Q = s2|s3')
  const na = B.not(a, '!a'), nb = B.not(b, '!b'), nc = B.not(c, '!c'), nd = B.not(d, '!d')
  const R = B.nand(na, nc, 'R = a|c'), S = B.nand(nb, nd, 'S = b|d')
  const nP = B.not(P, '!P'), nQ = B.not(Q, '!Q'), nR = B.not(R, '!R'), nS = B.not(S, '!S')
  const C = B.nand(nP, nQ, 'C = any critical'), nC = B.not(C, '!C')
  const A = B.nand(nR, nS, 'A = any minor'), nA = B.not(A, '!A')
  const t1 = B.nand(a, c, '!(a·c)'), t5 = B.nand(b, d, '!(b·d)'), bd = B.not(t5, 'b·d')
  const t7 = B.nand(bd, R, '!(b·d·(a|c))'), T = B.nand(t1, t7, 'T = combo or 3+ minors'), nT = B.not(T, '!T')
  B.nand(nC, nA, 'ALERT = C|A  (out0)')
  B.nand(nC, nT, 'BLOCK = C|T  (out1)')
  const bytes = B.encode()
  return { builder: B, gates: B.gates, bytes, nIn: N_IN, nOut: N_OUT, gateCount: B.gates.length }
}

let cached: DecodedNetlist | null = null
export function policyNetlist(): DecodedNetlist {
  if (!cached) {
    const c = buildPolicyCircuit()
    cached = decodeNetlist(c.bytes, c.nIn, c.nOut)
  }
  return cached
}

/** Local gate-level simulation of the exact bytes that get taped out. */
export function simulatePolicy(flags: ArrayLike<number>): { verdict: PolicyVerdict; inputByte: number; outputByte: number } {
  const out = simulate(policyNetlist(), flags)
  return { verdict: verdictFromOutputs(out), inputByte: packBits(flags)[0], outputByte: packBits(out)[0] }
}

/** tapeout.net canvas file ("Open file" in the canvas). The canvas adds 2 buffer NANDs per output on compile. */
export function canvasJson(): string {
  const { gates } = buildPolicyCircuit()
  const nodes: { id: string; type: string; position: { x: number; y: number }; data: Record<string, unknown> }[] = []
  const edges: { id: string; source: string; sourceHandle: string; target: string; targetHandle: string }[] = []
  const sigNode = new Map<number, string>()
  for (let i = 0; i < N_IN; i++) {
    const id = `in${i}`
    nodes.push({ id, type: 'input', position: { x: 0, y: i * 90 }, data: { index: i, value: 0 } })
    sigNode.set(2 + i, id)
  }
  // simple layered layout by depth
  const depth = new Map<number, number>()
  for (let i = 0; i < N_IN + 2; i++) depth.set(i, 0)
  const perCol = new Map<number, number>()
  gates.forEach((g, k) => {
    const dep = Math.max(depth.get(g.a)!, depth.get(g.b)!) + 1
    depth.set(g.out, dep)
    const row = perCol.get(dep) ?? 0
    perCol.set(dep, row + 1)
    const id = `g${k}`
    nodes.push({ id, type: 'nand', position: { x: dep * 220, y: row * 90 }, data: {} })
    sigNode.set(g.out, id)
    for (const [h, src] of [['a', g.a], ['b', g.b]] as const) {
      if (src < 2) throw new Error('constants not used in this design')
      edges.push({ id: `e${k}${h}`, source: sigNode.get(src)!, sourceHandle: 'out', target: id, targetHandle: h })
    }
  })
  const maxDep = Math.max(...depth.values())
  const outs = [gates[gates.length - 2], gates[gates.length - 1]]
  outs.forEach((g, i) => {
    const id = `out${i}`
    nodes.push({ id, type: 'output', position: { x: (maxDep + 1) * 220, y: i * 90 }, data: { index: i } })
    edges.push({ id: `eo${i}`, source: sigNode.get(g.out)!, sourceHandle: 'out', target: id, targetHandle: 'in' })
  })
  return JSON.stringify({ format: 'tapeout-canvas', v: 1, at: 0, name: 'STANDBY risk policy v1', nodes, edges }, null, 1)
}

/** BLIF version (gate-for-gate). The canvas importer re-maps .names to NAND, so it costs more gates than the JSON route. */
export function blif(): string {
  const { gates } = buildPolicyCircuit()
  const name = (s: number) => (s >= 2 && s < 2 + N_IN ? FLAGS[s - 2].key.toLowerCase() : `n${s}`)
  const lines = ['# STANDBY risk policy v1 (28 NAND). out0 = alert, out1 = block', '.model standby_policy', `.inputs ${FLAGS.map((f) => f.key.toLowerCase()).join(' ')}`, '.outputs alert block']
  gates.forEach((g, k) => {
    const out = k === gates.length - 2 ? 'alert' : k === gates.length - 1 ? 'block' : name(g.out)
    if (g.a === g.b) lines.push(`.names ${name(g.a)} ${out}`, '0 1')
    else lines.push(`.names ${name(g.a)} ${name(g.b)} ${out}`, '0- 1', '-0 1')
  })
  lines.push('.end', '')
  return lines.join('\n')
}
