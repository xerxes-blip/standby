import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkLink, checkWallet, scanMessage, analyzeFile, checkNetwork } from '../src/engine'
import type { Finding } from '../src/engine'
import {
  FLAGS, blif, buildPolicyCircuit, canvasJson, combinedVerdict, evaluateFlags, evaluatePolicy, extractFlags, flagForFinding,
  onChainConfigured, referencePolicy, simulatePolicy, verdictFromOutputByte,
} from '../src/tapeout'
import { decodeNetlist, encodeNands, fromHex, packBits, simulate, toHex, unpackBits } from '../src/tapeout/netlist'

const allInputs = () => Array.from({ length: 256 }, (_, x) => Array.from({ length: 8 }, (_, i) => (x >> i) & 1))

/** A second, deliberately different evaluator: walks raw bytes with DataView and boolean logic. */
function evalRaw(bytes: Uint8Array, nIn: number, nOut: number, input: number): number {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const sig: boolean[] = [false, true]
  for (let i = 0; i < nIn; i++) sig.push(((input >> i) & 1) === 1)
  for (let p = 0; p < bytes.length; p += 7) {
    expect(dv.getUint8(p)).toBe(0)
    const a = (dv.getUint8(p + 1) << 16) | dv.getUint16(p + 2), b = (dv.getUint8(p + 4) << 16) | dv.getUint16(p + 5)
    sig.push(!(sig[a] && sig[b]))
  }
  let out = 0
  sig.slice(sig.length - nOut).forEach((v, i) => { if (v) out |= 1 << i })
  return out
}

describe('TapeOut netlist format', () => {
  it('encodes NAND as 0x00 + u24 a + u24 b (7 bytes)', () => {
    expect(toHex(encodeNands([{ a: 2, b: 0x010203 }]))).toBe('0x00000002010203')
  })
  it('packs eval() inputs LSB-first', () => {
    expect(toHex(packBits([1, 0, 0, 0, 1, 0, 0, 0, 1]))).toBe('0x1101')
    expect(Array.from(unpackBits([0x03], 2))).toEqual([1, 1])
    expect(toHex(fromHex('0xa0ff'))).toBe('0xa0ff')
  })
  it('decodes a real on-chain netlist (TAPELIQUID #1 on X Layer) and simulates like eval()', () => {
    // netlist(1) on 0x69f6…62ca, read 2026-12-02; chain answered eval(0x00)=0x01 and eval(0x03)=0x00
    const net = decodeNetlist(fromHex('0x000000020000030000000400000400000005000005'), 2, 1)
    expect(net.gates.length).toBe(3)
    expect(Array.from(simulate(net, [0, 0]))).toEqual([1])
    expect(Array.from(simulate(net, [1, 1]))).toEqual([0])
  })
  it('rejects forward references and latches', () => {
    expect(() => decodeNetlist(fromHex('0x00000003000004'), 1, 1)).toThrow(/future/)
    expect(() => decodeNetlist(fromHex('0x01000002'), 1, 1)).toThrow(/opcode/)
  })
})

describe('STANDBY policy circuit', () => {
  const c = buildPolicyCircuit()
  it('is small: 28 NAND, 196 bytes, 8 in / 2 out, far under the ~40 KB tape-out limit', () => {
    expect(c.gateCount).toBe(28)
    expect(c.bytes.length).toBe(196)
    expect(c.nIn).toBe(8)
    expect(c.nOut).toBe(2)
  })
  it('only reads existing signals, never constants, and every gate feeds something or is an output', () => {
    const used = new Set<number>()
    c.gates.forEach((g) => { expect(g.a).toBeLessThan(g.out); expect(g.b).toBeLessThan(g.out); expect(g.a).toBeGreaterThan(1); used.add(g.a); used.add(g.b) })
    const outs = new Set([c.gates.at(-1)!.out, c.gates.at(-2)!.out])
    for (const g of c.gates) expect(used.has(g.out) || outs.has(g.out)).toBe(true)
  })
  it('gate netlist == reference policy for all 256 inputs (two independent evaluators)', () => {
    for (const bits of allInputs()) {
      const x = packBits(bits)[0]
      const ref = referencePolicy(bits)
      expect(simulatePolicy(bits).verdict).toBe(ref)
      expect(verdictFromOutputByte(evalRaw(c.bytes, 8, 2, x))).toBe(ref)
    }
  })
  it('never outputs the impossible code 0x02 and uses 0x00/0x01/0x03', () => {
    const seen = new Set(allInputs().map((b) => simulatePolicy(b).outputByte))
    expect([...seen].sort()).toEqual([0, 1, 3])
  })
  it('follows the written rules', () => {
    const v = (...on: number[]) => referencePolicy(Array.from({ length: 8 }, (_, i) => (on.includes(i) ? 1 : 0)))
    expect(v()).toBe('safe')
    for (const i of [0, 1, 2, 3]) expect(v(i)).toBe('block')
    for (const i of [4, 5, 6, 7]) expect(v(i)).toBe('warn')
    expect(v(5, 7)).toBe('warn')
    expect(v(4, 6)).toBe('block') // unknown spender + pressure
    expect(v(5, 6, 7)).toBe('block') // 3 minors
    expect(v(4, 5)).toBe('warn')
  })
  it('the tapeout.net canvas file compiles (canvas rules + 2 buffers per output) to an equivalent 32-gate circuit', () => {
    const file = JSON.parse(canvasJson())
    expect(file.format).toBe('tapeout-canvas')
    // Port of tapeout.net's canvas compiler: inputs 2.., NANDs in topological order, then NOT-NOT buffer per output.
    const nodes = new Map<string, { id: string; type: string; data: { index?: number } }>(file.nodes.map((n: { id: string }) => [n.id, n]))
    const src = new Map<string, string>(file.edges.map((e: { target: string; targetHandle: string; source: string }) => [`${e.target}:${e.targetHandle}`, e.source]))
    const nands = file.nodes.filter((n: { type: string }) => n.type === 'nand')
    const sig = new Map<string, number>()
    for (const n of file.nodes) if (n.type === 'input') sig.set(n.id, 2 + n.data.index)
    let next = 10
    const order: string[] = []
    const pending = [...nands.map((n: { id: string }) => n.id)]
    while (pending.length) {
      const i = pending.findIndex((id) => ['a', 'b'].every((h) => sig.has(src.get(`${id}:${h}`)!) || order.includes(src.get(`${id}:${h}`)!)))
      const [id] = pending.splice(i, 1)
      order.push(id)
      sig.set(id, next++)
    }
    const gates = order.map((id) => ({ a: sig.get(src.get(`${id}:a`)!)!, b: sig.get(src.get(`${id}:b`)!)! }))
    const outs = file.nodes.filter((n: { type: string }) => n.type === 'output').sort((p: { data: { index: number } }, q: { data: { index: number } }) => p.data.index - q.data.index)
    const inv = outs.map((o: { id: string }) => { const s = sig.get(src.get(`${o.id}:in`)!)!; gates.push({ a: s, b: s }); return next++ })
    inv.forEach((s: number) => { gates.push({ a: s, b: s }); next++ })
    expect(nodes.size).toBe(8 + 28 + 2)
    expect(gates.length).toBe(32)
    const bytes = encodeNands(gates)
    for (let x = 0; x < 256; x++) expect(verdictFromOutputByte(evalRaw(bytes, 8, 2, x))).toBe(referencePolicy(allInputs()[x]))
  })
  it('exports a BLIF with every gate', () => {
    const b = blif()
    expect(b).toContain('.inputs impersonation secret_request asset_drain malware unknown_party insecure pressure disguise')
    expect(b.match(/^\.names /gm)!.length).toBe(28)
    expect(b.trim().endsWith('.end')).toBe(true)
  })
  it('the committed circuit/ artifacts match the code', () => {
    expect(readFileSync('circuit/standby-policy.netlist.hex', 'utf8').trim()).toBe(toHex(c.bytes))
    expect(JSON.parse(readFileSync('circuit/standby-policy.json', 'utf8')).gateCount).toBe(28)
  })
})

describe('flag extractor (scanner findings → circuit inputs)', () => {
  const pad = (hex: string) => hex.replace(/^0x/, '').padStart(64, '0')
  const keys = (r: { findings: Finding[] }) => extractFlags(r).reasons.map((x) => x.flag.key)
  it('unlimited approval to an unknown spender → ASSET_DRAIN + UNKNOWN_PARTY → block', async () => {
    const r = checkWallet({ request: '0x095ea7b3' + pad('0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0') + 'f'.repeat(64) })
    expect(keys(r)).toEqual(expect.arrayContaining(['ASSET_DRAIN', 'UNKNOWN_PARTY']))
    expect((await evaluatePolicy(r)).verdict).toBe('block')
  })
  it('seed-phrase request → SECRET_REQUEST → block', async () => {
    const r = scanMessage('URGENT: your wallet is locked. Reply with your 12-word recovery phrase to restore access within 24 hours.')
    expect(keys(r)).toContain('SECRET_REQUEST')
    expect((await evaluatePolicy(r)).verdict).toBe('block')
  })
  it('look-alike crypto domain → IMPERSONATION → block', async () => {
    const r = checkLink('https://metamask-wallet-verify.xyz/connect')
    expect((await evaluatePolicy(r)).verdict).toBe('block')
  })
  it('plain http page → INSECURE → warn; official https → safe', async () => {
    expect((await evaluatePolicy(checkLink('http://example.com'))).verdict).toBe('warn')
    expect((await evaluatePolicy(checkLink('https://www.google.com'))).verdict).toBe('safe')
  })
  it('disguised executable → MALWARE → block', async () => {
    const r = analyzeFile({ name: 'invoice.pdf.exe', size: 4, bytes: new Uint8Array([0x4d, 0x5a, 0, 0]) })
    expect(keys(r)).toContain('MALWARE')
    expect((await evaluatePolicy(r)).verdict).toBe('block')
  })
  it('network check maps without crashing', async () => {
    const r = checkNetwork({ online: true, type: 'wifi', protocol: 'https:' } as never, { public: true, open: true } as never)
    await expect(evaluatePolicy(r)).resolves.toHaveProperty('verdict')
  })
  it('info findings never raise flags; prefixes are understood', () => {
    expect(flagForFinding({ id: 'official', severity: 'info', title: '', detail: '' })).toBe(-1)
    expect(flagForFinding({ id: 'site:lookalike', severity: 'critical', title: '', detail: '' })).toBe(0)
    expect(flagForFinding({ id: 'link:https://x.y', severity: 'high', title: '', detail: '' })).toBe(7)
    expect(flagForFinding({ id: 'brand-new-check', severity: 'critical', title: '', detail: '' })).toBe(0)
  })
  it('every non-info finding id in the engine maps to a flag on purpose', () => {
    const src = readdirSync('src/engine').map((f) => readFileSync(`src/engine/${f}`, 'utf8')).join('\n') + readFileSync('src/lib/intel.ts', 'utf8')
    const ids = new Set([...src.matchAll(/id: '([a-z0-9-]+)', severity: ([^,]+),/g)].filter((m) => !m[2].includes("'info'") || m[2].includes('?')).map((m) => m[1]))
    const ignoredOnPurpose = new Set(['approval', 'transfer'])
    for (const id of ids) {
      if (ignoredOnPurpose.has(id)) continue
      expect([id, flagForFinding({ id, severity: 'high', title: '', detail: '' })]).not.toEqual([id, -1])
    }
    expect(ids.size).toBeGreaterThan(50)
  })
})

describe('policy runner', () => {
  it('runs simulated and says so when no circuit is configured', async () => {
    expect(onChainConfigured()).toBe(false)
    const o = await evaluateFlags({ bits: [0, 1, 0, 0, 0, 0, 0, 0], reasons: [{ flag: FLAGS[1], findings: [] }] })
    expect(o.source).toBe('simulated')
    expect(o.verdict).toBe('block')
    expect(o.inputHex).toBe('0x02')
    expect(o.outputHex).toBe('0x03')
    expect(o.note).toMatch(/locally/)
  })
  it('final verdict is the stricter of engine and policy', () => {
    expect(combinedVerdict('safe', 'warn')).toBe('caution')
    expect(combinedVerdict('danger', 'safe')).toBe('danger')
    expect(combinedVerdict('caution', 'block')).toBe('danger')
    expect(combinedVerdict('safe')).toBe('safe')
  })
})
