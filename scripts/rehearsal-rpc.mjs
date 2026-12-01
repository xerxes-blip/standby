// Local "rehearsal" JSON-RPC for X Layer, for demos and screenshots BEFORE the real tape-out.
// Read calls to the chosen processor are answered by eth_simulateV1 on the public dRPC node,
// in a virtual block where STANDBY's circuit has just been taped out (as an existing NAND holder).
// Everything else is forwarded to https://rpc.xlayer.tech. Nothing is signed or sent.
//
//   node scripts/rehearsal-rpc.mjs            -> http://127.0.0.1:8546, prints the env vars to use
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { decodeFunctionResult, encodeFunctionData, parseAbi, toHex } from 'viem'

const PORT = Number(process.env.PORT || 8546)
const SIM = 'https://xlayer.drpc.org'
const UP = 'https://rpc.xlayer.tech'
const PROCESSOR = (process.env.PROCESSOR || '0x526B96238cc418d909005e2E2D79e327da4BD0f7').toLowerCase() // "My 4004", open NAND supply
const HOLDER = process.env.HOLDER || '0xb2E2609F5DecB2908A5Ab3196b9d78c4dB71134d' // its creator, holds NAND
const meta = JSON.parse(readFileSync(new URL('../circuit/standby-policy.json', import.meta.url), 'utf8'))
const abi = parseAbi(['function tapeout(bytes nl, uint32 nIn, uint32 nOut) payable returns (uint256)'])
const tape = { from: HOLDER, to: PROCESSOR, value: toHex(1300000000000000n), data: encodeFunctionData({ abi, functionName: 'tapeout', args: [meta.netlist, 8, 2] }) }

const rpc = async (url, body) => (await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json()
const sim = async (calls) => {
  const j = await rpc(SIM, { jsonrpc: '2.0', id: 1, method: 'eth_simulateV1', params: [{ blockStateCalls: [{ calls: [tape, ...calls] }] }, 'latest'] })
  if (j.error) throw new Error(j.error.message)
  return j.result[0].calls
}
const [t] = await sim([])
const circuitId = decodeFunctionResult({ abi, functionName: 'tapeout', data: t.returnData })

async function handle(req) {
  if (req.method === 'eth_call' && req.params?.[0]?.to?.toLowerCase() === PROCESSOR) {
    const { to, data } = req.params[0]
    const [, r] = await sim([{ from: HOLDER, to, data }])
    if (r.status !== '0x1') return { jsonrpc: '2.0', id: req.id, error: { code: 3, message: 'execution reverted', data: r.returnData } }
    return { jsonrpc: '2.0', id: req.id, result: r.returnData }
  }
  return { ...(await rpc(UP, req)), id: req.id }
}

createServer(async (q, s) => {
  s.setHeader('access-control-allow-origin', '*')
  s.setHeader('access-control-allow-headers', 'content-type')
  if (q.method === 'OPTIONS') return s.end()
  let b = ''
  for await (const c of q) b += c
  try {
    const body = JSON.parse(b)
    const out = Array.isArray(body) ? await Promise.all(body.map(handle)) : await handle(body)
    s.setHeader('content-type', 'application/json')
    s.end(JSON.stringify(out))
  } catch (e) {
    s.statusCode = 500
    s.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32000, message: String(e.message || e) } }))
  }
}).listen(PORT, '127.0.0.1', () => {
  console.log(`rehearsal RPC on http://127.0.0.1:${PORT}  (simulated circuit #${circuitId} on ${PROCESSOR})`)
  console.log(`VITE_XLAYER_RPC=http://127.0.0.1:${PORT} VITE_TAPEOUT_PROCESSOR=${PROCESSOR} VITE_TAPEOUT_CIRCUIT_ID=${circuitId}`)
})
