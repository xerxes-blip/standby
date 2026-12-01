// READ-ONLY end-to-end rehearsal on X Layer mainnet state (nothing is signed or sent).
// Uses eth_simulateV1 (supported by the public dRPC X Layer node) to simulate, in one virtual block:
//   1. tapeout(STANDBY netlist, 8, 2) as an existing NAND holder, then
//   2. eval(newCircuitId, input) for all 256 possible flag bytes,
// and checks every on-chain answer against the reference policy.
//
//   node scripts/tapeout-rehearsal.mjs [--processor 0x..] [--from 0x..] [--rpc https://xlayer.drpc.org]
import { readFileSync } from 'node:fs'
import { createPublicClient, decodeAbiParameters, decodeFunctionResult, encodeFunctionData, http, parseAbi, toHex } from 'viem'

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const SIM_RPC = arg('--rpc', 'https://xlayer.drpc.org')
const PROCESSOR = arg('--processor', '0x69f663931209096037474d7c20402232e5c762ca') // TAPELIQUID (certified on tapeout.net)
// --fresh: rehearse D's exact path from a brand-new wallet (balance overridden to 1 OKB in the simulation only):
// mint the 28 NAND on the processor, then tape out, then eval.
const FRESH = process.argv.includes('--fresh')
const FROM = FRESH ? '0x574d8a1b00000000000000000000000000057a4d' : arg('--from', '0x585d2DF4B8fDDA783B074555e6F3787e3fCB39D7') // default: TAPELIQUID creator, holds NAND
const meta = JSON.parse(readFileSync(new URL('../circuit/standby-policy.json', import.meta.url), 'utf8'))
const abi = parseAbi([
  'function tapeout(bytes nl, uint32 nIn, uint32 nOut) payable returns (uint256)',
  'function eval(uint256 id, bytes inputs) view returns (bytes)',
  'function circuitInfo(uint256 id) view returns (uint32 nIn, uint32 nOut, uint32 nState, uint32 gateCount)',
  'function TAPEOUT_FEE() view returns (uint256)',
])
const c = createPublicClient({ transport: http(SIM_RPC) })
const fee = await c.readContract({ address: PROCESSOR, abi, functionName: 'TAPEOUT_FEE' })
const T = parseAbi(['function transistors() view returns (address)', 'function mintPrice() view returns (uint256)', 'function protocolFee() view returns (uint256)', 'function mint(uint256 id, uint256 amount) payable'])
const pre = []
if (FRESH) {
  const tr = await c.readContract({ address: PROCESSOR, abi: T, functionName: 'transistors' })
  const [price, pfee] = await Promise.all([c.readContract({ address: tr, abi: T, functionName: 'mintPrice' }), c.readContract({ address: tr, abi: T, functionName: 'protocolFee' })])
  const cost = price * BigInt(meta.nNand) + pfee
  console.log(`fresh wallet: minting ${meta.nNand} NAND for ${Number(cost) / 1e18} OKB in the simulation`)
  pre.push({ from: FROM, to: tr, value: toHex(cost), data: encodeFunctionData({ abi: T, functionName: 'mint', args: [0n, BigInt(meta.nNand)] }) })
}
const tape = { from: FROM, to: PROCESSOR, value: toHex(fee), data: encodeFunctionData({ abi, functionName: 'tapeout', args: [meta.netlist, 8, 2] }) }

async function simulate(calls) {
  const r = await fetch(SIM_RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_simulateV1', params: [{ blockStateCalls: [{ stateOverrides: FRESH ? { [FROM]: { balance: toHex(10n ** 18n) } } : undefined, calls: [...pre, ...calls] }] }, 'latest'] }) })
  const j = await r.json()
  if (j.error) throw new Error(JSON.stringify(j.error))
  const all = j.result[0].calls
  for (const [i, r] of all.slice(0, pre.length).entries()) if (r.status !== '0x1') throw new Error(`pre-call ${i} (mint) reverted: ${JSON.stringify(r).slice(0, 300)}`)
  return all.slice(pre.length)
}

// Step 1: learn the id the tapeout would mint.
const [first] = await simulate([tape])
if (first.status !== '0x1') throw new Error('tapeout reverted in simulation: ' + JSON.stringify(first))
const id = decodeFunctionResult({ abi, functionName: 'tapeout', data: first.returnData })
console.log(`simulated tapeout OK on ${PROCESSOR}: circuit #${id}, gasUsed ${BigInt(first.gasUsed)}`)

// Step 2: tapeout + circuitInfo + 256 evals in the same simulated block.
const evals = Array.from({ length: 256 }, (_, x) => ({ from: FROM, to: PROCESSOR, data: encodeFunctionData({ abi, functionName: 'eval', args: [id, toHex(Uint8Array.of(x))] }) }))
const info = { from: FROM, to: PROCESSOR, data: encodeFunctionData({ abi, functionName: 'circuitInfo', args: [id] }) }
const out = await simulate([tape, info, ...evals])
const [nIn, nOut, nState, gateCount] = decodeAbiParameters([{ type: 'uint32' }, { type: 'uint32' }, { type: 'uint32' }, { type: 'uint32' }], out[1].returnData)
console.log(`circuitInfo(#${id}) = nIn ${nIn}, nOut ${nOut}, nState ${nState}, gateCount ${gateCount}`)

const CODES = { '0x00': 'safe', '0x01': 'warn', '0x03': 'block' }
const ref = (x) => {
  const f = (i) => (x >> i) & 1
  const crit = f(0) | f(1) | f(2) | f(3), minors = f(4) + f(5) + f(6) + f(7)
  return crit || (f(4) & f(6)) || minors >= 3 ? 'block' : minors ? 'warn' : 'safe'
}
let bad = 0, gasMax = 0n
const tally = {}
for (let x = 0; x < 256; x++) {
  const r = out[2 + x]
  if (r.status !== '0x1') { bad++; console.log('eval reverted for', x); continue }
  const bytes = decodeFunctionResult({ abi, functionName: 'eval', data: r.returnData })
  const v = CODES[bytes] ?? `?${bytes}`
  tally[v] = (tally[v] ?? 0) + 1
  if (BigInt(r.gasUsed) > gasMax) gasMax = BigInt(r.gasUsed)
  if (v !== ref(x)) { bad++; console.log(`MISMATCH input 0x${x.toString(16)}: chain ${bytes} (${v}) vs reference ${ref(x)}`) }
}
console.log(`on-chain eval vs reference policy: ${256 - bad}/256 match`, tally, `max eval gas ${gasMax}`)
process.exit(bad ? 1 : 0)
