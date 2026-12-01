// Generates the TapeOut artifacts for STANDBY's policy circuit into ./circuit
// Run: node scripts/build-circuit.ts
import { mkdirSync, writeFileSync } from 'node:fs'
import { FLAGS, N_IN, N_OUT, blif, buildPolicyCircuit, canvasJson, referencePolicy, simulatePolicy } from '../src/tapeout/policy.ts'
import { toHex } from '../src/tapeout/netlist.ts'

const c = buildPolicyCircuit()
mkdirSync('circuit', { recursive: true })
const hex = toHex(c.bytes)
const rows: { input: string; flags: string[]; output: string; verdict: string }[] = []
for (let x = 0; x < 256; x++) {
  const bits = Array.from({ length: N_IN }, (_, i) => (x >> i) & 1)
  const s = simulatePolicy(bits)
  if (s.verdict !== referencePolicy(bits)) throw new Error(`mismatch at ${x}`)
  rows.push({ input: '0x' + x.toString(16).padStart(2, '0'), flags: FLAGS.filter((f) => bits[f.index]).map((f) => f.key), output: '0x' + s.outputByte.toString(16).padStart(2, '0'), verdict: s.verdict })
}
writeFileSync('circuit/standby-policy.netlist.hex', hex + '\n')
writeFileSync('circuit/standby-policy.json', JSON.stringify({
  name: 'STANDBY risk policy v1',
  nIn: N_IN, nOut: N_OUT, gateCount: c.gateCount, nNand: c.gateCount, nLatch: 0, bytes: c.bytes.length,
  netlist: hex,
  tapeoutCall: { fn: 'tapeout(bytes nl, uint32 nIn, uint32 nOut)', args: [hex, N_IN, N_OUT] },
  inputs: FLAGS.map((f) => ({ bit: f.index, key: f.key, label: f.label, critical: f.critical })),
  outputs: [{ bit: 0, key: 'ALERT' }, { bit: 1, key: 'BLOCK' }],
  outputCodes: { '0x00': 'safe', '0x01': 'warn', '0x03': 'block' },
  gates: c.gates.map((g) => ({ out: g.out, a: g.a, b: g.b, note: g.name })),
}, null, 2) + '\n')
writeFileSync('circuit/standby-policy.tapeout-canvas.json', canvasJson() + '\n')
writeFileSync('circuit/standby-policy.blif', blif())
const md = ['# STANDBY policy v1: full truth table (256 rows)', '', `Netlist: ${c.gateCount} NAND, ${c.bytes.length} bytes. Input byte bit i = flag i. Output byte: 0x00 safe, 0x01 warn, 0x03 block.`, '', '| input | flags on | output | verdict |', '|---|---|---|---|',
  ...rows.map((r) => `| ${r.input} | ${r.flags.join(', ') || '(none)'} | ${r.output} | ${r.verdict} |`), '']
writeFileSync('circuit/TRUTH_TABLE.md', md.join('\n'))
const count = rows.reduce<Record<string, number>>((m, r) => ((m[r.verdict] = (m[r.verdict] ?? 0) + 1), m), {})
console.log(`wrote circuit/: ${c.gateCount} gates, ${c.bytes.length} bytes, verdicts`, count)
