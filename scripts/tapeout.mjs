// Tape out STANDBY's policy circuit on X Layer with YOUR OWN wallet.
//
// Safety:
//   - Your key is read from ./.env (PRIVATE_KEY=0x...). .env is git-ignored and never leaves your computer.
//     Use a fresh wallet holding only a little OKB. Never paste the key into chat, a website, or a bot.
//   - Without --send this script only reads the chain and prints the plan and the exact cost.
//
// Usage:
//   node scripts/tapeout.mjs --processor 0x<processor>              # plan + live fee check (read-only)
//   node scripts/tapeout.mjs --processor 0x<processor> --send       # mint missing NAND (if any) + tape out
import { readFileSync, existsSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import {
  createPublicClient, createWalletClient, decodeEventLog, defineChain, encodeFunctionData, formatEther, http, parseAbi, toHex,
} from 'viem'
import { privateKeyToAccount } from 'viem/accounts'

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const has = (k) => process.argv.includes(k)

// --- tiny .env loader (no dependency) ---
const env = { ...process.env }
if (existsSync('.env')) for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !(m[1] in process.env)) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
}

const RPC = arg('--rpc', env.XLAYER_RPC || 'https://rpc.xlayer.tech')
const FACTORY = '0x1f09daefa827f02cbb40967cc91b259763760761'
const EXPECTED_FEE = 1300000000000000n // 0.0013 OKB: the value tapeout.net itself expects on X Layer
const PROCESSOR = arg('--processor', env.TAPEOUT_PROCESSOR)
if (!PROCESSOR || !/^0x[0-9a-fA-F]{40}$/.test(PROCESSOR)) {
  console.error('Pass --processor 0x... (see TAPEOUT.md for how to pick one).'); process.exit(1)
}
const meta = JSON.parse(readFileSync(new URL('../circuit/standby-policy.json', import.meta.url), 'utf8'))
const NEED = BigInt(meta.nNand)

const xlayer = defineChain({ id: 196, name: 'X Layer', nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 }, rpcUrls: { default: { http: [RPC] } } })
const pub = createPublicClient({ chain: xlayer, transport: http(RPC) })
const C = parseAbi([
  'function tapeout(bytes nl, uint32 nIn, uint32 nOut) payable returns (uint256)',
  'function TAPEOUT_FEE() view returns (uint256)',
  'function transistors() view returns (address)',
  'function name() view returns (string)',
  'function eval(uint256 id, bytes inputs) view returns (bytes)',
  'function circuitInfo(uint256 id) view returns (uint32 nIn, uint32 nOut, uint32 nState, uint32 gateCount)',
  'event TapedOut(uint256 indexed circuitId, address indexed author, uint32 gateCount, uint32 nState)',
])
const T = parseAbi([
  'function mintPrice() view returns (uint256)', 'function protocolFee() view returns (uint256)',
  'function supplyCap() view returns (uint256)', 'function minted() view returns (uint256)',
  'function balanceOf(address a, uint256 id) view returns (uint256)', 'function mint(uint256 id, uint256 amount) payable',
  'function BEM() view returns (address)',
])
const F = parseAbi(['function isCPU(address) view returns (bool)'])
const read = (address, abi, functionName, args) => pub.readContract({ address, abi, functionName, args })

if (await pub.getChainId() !== 196) throw new Error('RPC is not X Layer mainnet (chain 196)')
if (!(await read(FACTORY, F, 'isCPU', [PROCESSOR]))) throw new Error('That address is not a TapeOut processor on X Layer')

const pk = env.PRIVATE_KEY
const account = pk && /^0x[0-9a-fA-F]{64}$/.test(pk.trim()) ? privateKeyToAccount(pk.trim()) : null
const [name, fee, transistors] = await Promise.all([read(PROCESSOR, C, 'name'), read(PROCESSOR, C, 'TAPEOUT_FEE'), read(PROCESSOR, C, 'transistors')])
const [mintPrice, protocolFee, cap, minted] = await Promise.all(['mintPrice', 'protocolFee', 'supplyCap', 'minted'].map((f) => read(transistors, T, f)))
let bemPriced = false
try { bemPriced = BigInt(await read(transistors, T, 'BEM')) !== 0n } catch { /* not BEM-priced */ }
const have = account ? await read(transistors, T, 'balanceOf', [account.address, 0n]) : 0n
const need = have >= NEED ? 0n : NEED - have
const mintCost = need ? mintPrice * need + protocolFee : 0n
const gasPrice = await pub.getGasPrice()
const okb = account ? await pub.getBalance({ address: account.address }) : 0n

console.log(`\nProcessor     ${name}  ${PROCESSOR}`)
console.log(`TAPEOUT_FEE   ${formatEther(fee)} OKB ${fee === EXPECTED_FEE ? '(matches tapeout.net)' : '(DIFFERENT from the 0.0013 OKB tapeout.net expects: check before continuing)'}`)
console.log(`NAND price    ${formatEther(mintPrice)} OKB each + ${formatEther(protocolFee)} OKB protocol fee per mint   supply ${minted}/${cap}`)
if (bemPriced) console.log('WARNING: this processor is priced in BEM, not OKB. Use tapeout.net for it or pick another processor.')
console.log(`Circuit       ${meta.nNand} NAND, ${meta.bytes} bytes`)
console.log(`Wallet        ${account ? account.address : '(no PRIVATE_KEY in .env: plan only)'}  OKB ${formatEther(okb)}  NAND held ${have}`)
console.log(`To mint       ${need} NAND → ${formatEther(mintCost)} OKB${need > cap - minted ? '  (NOT ENOUGH SUPPLY LEFT: buy NAND on the tapeout.net market instead)' : ''}`)
const gasBudget = 400000n * gasPrice + (need ? 200000n * gasPrice : 0n)
const total = mintCost + fee + gasBudget
console.log(`Total         ≈ ${formatEther(total)} OKB (incl. ≤ ${formatEther(gasBudget)} OKB gas at ${Number(gasPrice) / 1e9} gwei)\n`)

if (!has('--send')) { console.log('Read-only plan. Re-run with --send to mint and tape out.'); process.exit(0) }
if (!account) throw new Error('Put PRIVATE_KEY=0x... for a fresh, low-balance wallet in .env first')
if (bemPriced) throw new Error('BEM-priced processor: not supported by this script')
if (need > cap - minted) throw new Error('not enough NAND supply left on this processor')
if (fee !== EXPECTED_FEE && !has('--accept-fee')) throw new Error('unexpected TAPEOUT_FEE; re-run with --accept-fee if you checked it')
if (okb < total) throw new Error(`wallet has ${formatEther(okb)} OKB, needs about ${formatEther(total)}`)

// Simulate first, so a revert costs nothing.
const data = encodeFunctionData({ abi: C, functionName: 'tapeout', args: [meta.netlist, meta.nIn, meta.nOut] })
const rl = createInterface({ input: process.stdin, output: process.stdout })
const ok = (await rl.question(`Type TAPEOUT to spend ≈ ${formatEther(total)} OKB from ${account.address}: `)).trim() === 'TAPEOUT'
rl.close()
if (!ok) { console.log('Cancelled. Nothing was sent.'); process.exit(0) }

const wallet = createWalletClient({ account, chain: xlayer, transport: http(RPC) })
if (need) {
  console.log(`Minting ${need} NAND…`)
  const h = await wallet.writeContract({ address: transistors, abi: T, functionName: 'mint', args: [0n, need], value: mintCost })
  const r = await pub.waitForTransactionReceipt({ hash: h })
  if (r.status !== 'success') throw new Error('mint failed: ' + h)
  console.log('  minted:', h)
}
await pub.call({ account: account.address, to: PROCESSOR, data, value: fee }) // throws on revert
console.log('Taping out…')
const hash = await wallet.sendTransaction({ to: PROCESSOR, data, value: fee })
const receipt = await pub.waitForTransactionReceipt({ hash })
if (receipt.status !== 'success') throw new Error('tapeout failed: ' + hash)
let circuitId = null
for (const log of receipt.logs) {
  if (log.address.toLowerCase() !== PROCESSOR.toLowerCase()) continue
  try { const ev = decodeEventLog({ abi: C, ...log }); if (ev.eventName === 'TapedOut') circuitId = ev.args.circuitId } catch { /* other event */ }
}
console.log(`Taped out! tx ${hash}  circuit #${circuitId}`)

// Verify the live circuit for all 256 inputs with free read-only calls.
const ref = (x) => { const f = (i) => (x >> i) & 1; const c = f(0) | f(1) | f(2) | f(3), m = f(4) + f(5) + f(6) + f(7); return c || (f(4) & f(6)) || m >= 3 ? 'block' : m ? 'warn' : 'safe' }
const CODES = { '0x00': 'safe', '0x01': 'warn', '0x03': 'block' }
let bad = 0
for (let x = 0; x < 256; x++) if (CODES[await read(PROCESSOR, C, 'eval', [circuitId, toHex(Uint8Array.of(x))])] !== ref(x)) bad++
console.log(bad ? `WARNING: ${bad} inputs disagree with the reference policy` : 'Verified: all 256 inputs match the STANDBY policy.')
console.log('\nAdd these lines to .env.local (or your host’s environment variables) and rebuild:')
console.log(`VITE_TAPEOUT_PROCESSOR=${PROCESSOR}\nVITE_TAPEOUT_CIRCUIT_ID=${circuitId}\nVITE_TAPEOUT_TX=${hash}`)
