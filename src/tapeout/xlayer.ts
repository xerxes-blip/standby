import { createPublicClient, defineChain, http, parseAbi, type PublicClient } from 'viem'
import { XLAYER } from './config.ts'
import { fromHex, toHex } from './netlist.ts'

export const CIRCUITS_ABI = parseAbi([
  'function eval(uint256 id, bytes inputs) view returns (bytes)',
  'function circuitInfo(uint256 id) view returns (uint32 nIn, uint32 nOut, uint32 nState, uint32 gateCount)',
  'function netlist(uint256 id) view returns (bytes)',
  'function ownerOf(uint256 id) view returns (address)',
  'function name() view returns (string)',
  'function transistors() view returns (address)',
  'function TAPEOUT_FEE() view returns (uint256)',
  'function nextId() view returns (uint256)',
  'function factory() view returns (address)',
  'function tapeout(bytes nl, uint32 nIn, uint32 nOut) payable returns (uint256)',
  'event TapedOut(uint256 indexed circuitId, address indexed author, uint32 gateCount, uint32 nState)',
])

export const FACTORY_ABI = parseAbi([
  'function isCPU(address) view returns (bool)',
  'function cpuCount() view returns (uint256)',
  'function cpuAt(uint256 i) view returns (address)',
])

export const TRANSISTORS_ABI = parseAbi([
  'function mintPrice() view returns (uint256)',
  'function protocolFee() view returns (uint256)',
  'function supplyCap() view returns (uint256)',
  'function minted() view returns (uint256)',
  'function balanceOf(address a, uint256 id) view returns (uint256)',
  'function mint(uint256 id, uint256 amount) payable',
])

export const xlayerChain = defineChain({
  id: XLAYER.chainId,
  name: XLAYER.name,
  nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
  rpcUrls: { default: { http: [XLAYER.rpc] } },
  blockExplorers: { default: { name: 'OKLink', url: XLAYER.explorer } },
})

let client: PublicClient | null = null
export function xlayerClient(rpc = XLAYER.rpc): PublicClient {
  if (!client || rpc !== XLAYER.rpc) {
    const c = createPublicClient({ chain: xlayerChain, transport: http(rpc, { timeout: 8000, retryCount: 1 }) }) as PublicClient
    if (rpc !== XLAYER.rpc) return c
    client = c
  }
  return client
}

/** Read-only eval() on the taped-out circuit. No wallet, no gas, no transaction. */
export async function evalOnChain(processor: `0x${string}`, circuitId: bigint, inputs: Uint8Array, c = xlayerClient()): Promise<Uint8Array> {
  const out = await c.readContract({ address: processor, abi: CIRCUITS_ABI, functionName: 'eval', args: [circuitId, toHex(inputs) as `0x${string}`] })
  return fromHex(out)
}

export async function circuitInfo(processor: `0x${string}`, circuitId: bigint, c = xlayerClient()) {
  const [nIn, nOut, nState, gateCount] = await c.readContract({ address: processor, abi: CIRCUITS_ABI, functionName: 'circuitInfo', args: [circuitId] })
  return { nIn: Number(nIn), nOut: Number(nOut), nState: Number(nState), gateCount: Number(gateCount) }
}

export async function netlistOnChain(processor: `0x${string}`, circuitId: bigint, c = xlayerClient()): Promise<Uint8Array> {
  return fromHex(await c.readContract({ address: processor, abi: CIRCUITS_ABI, functionName: 'netlist', args: [circuitId] }))
}
