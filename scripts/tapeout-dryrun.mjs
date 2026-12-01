// READ-ONLY rehearsal of the tape-out. Nothing is signed or sent.
// It asks an X Layer node to *simulate* tapeout(netlist, 8, 2) as if an existing NAND holder called it
// (eth_call + eth_estimateGas), proving the contract accepts STANDBY's netlist and showing the gas.
//
//   node scripts/tapeout-dryrun.mjs [--processor 0x...] [--from 0x<address holding >=28 NAND of that processor>]
import { readFileSync } from 'node:fs'
import { createPublicClient, decodeFunctionResult, encodeFunctionData, formatEther, http, parseAbi } from 'viem'

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const RPC = arg('--rpc', 'https://rpc.xlayer.tech')
// Defaults: TAPELIQUID, the X Layer processor tapeout.net lists as "certified", and its creator (a large NAND holder).
const PROCESSOR = arg('--processor', '0x69f663931209096037474d7c20402232e5c762ca')
const FROM = arg('--from', '0x585d2DF4B8fDDA783B074555e6F3787e3fCB39D7')
const netlist = readFileSync(new URL('../circuit/standby-policy.netlist.hex', import.meta.url), 'utf8').trim()

const abi = parseAbi([
  'function tapeout(bytes nl, uint32 nIn, uint32 nOut) payable returns (uint256)',
  'function TAPEOUT_FEE() view returns (uint256)',
  'function transistors() view returns (address)',
  'function name() view returns (string)',
  'function nextId() view returns (uint256)',
])
const tabi = parseAbi(['function balanceOf(address a, uint256 id) view returns (uint256)'])
const c = createPublicClient({ transport: http(RPC) })
const [name, fee, transistors, nextId, gasPrice] = await Promise.all([
  c.readContract({ address: PROCESSOR, abi, functionName: 'name' }),
  c.readContract({ address: PROCESSOR, abi, functionName: 'TAPEOUT_FEE' }),
  c.readContract({ address: PROCESSOR, abi, functionName: 'transistors' }),
  c.readContract({ address: PROCESSOR, abi, functionName: 'nextId' }),
  c.getGasPrice(),
])
const nand = await c.readContract({ address: transistors, abi: tabi, functionName: 'balanceOf', args: [FROM, 0n] })
console.log(`processor ${name} ${PROCESSOR}  nextId=${nextId}  TAPEOUT_FEE=${formatEther(fee)} OKB`)
console.log(`simulating as ${FROM} (holds ${nand} NAND)  netlist ${(netlist.length - 2) / 2} bytes`)
const data = encodeFunctionData({ abi, functionName: 'tapeout', args: [netlist, 8, 2] })
const res = await c.call({ account: FROM, to: PROCESSOR, data, value: fee })
const id = decodeFunctionResult({ abi, functionName: 'tapeout', data: res.data })
const gas = await c.estimateGas({ account: FROM, to: PROCESSOR, data, value: fee })
console.log(`OK: the contract accepts the netlist. It would mint circuit #${id}.`)
console.log(`gas ≈ ${gas}  gasPrice ${Number(gasPrice) / 1e9} gwei  → network fee ≈ ${formatEther(gas * gasPrice)} OKB (+ ${formatEther(fee)} OKB TAPEOUT_FEE)`)
