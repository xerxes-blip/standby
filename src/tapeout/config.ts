/** Build-time config (Vite env). Leave PROCESSOR / CIRCUIT_ID unset to run in simulated mode. */
const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {}

const addr = (v?: string) => (v && /^0x[0-9a-fA-F]{40}$/.test(v.trim()) ? (v.trim() as `0x${string}`) : null)
const id = (v?: string) => (v && /^\d{1,12}$/.test(v.trim()) ? BigInt(v.trim()) : null)

export const XLAYER = {
  chainId: 196,
  name: 'X Layer',
  currency: 'OKB',
  rpc: env.VITE_XLAYER_RPC?.trim() || 'https://rpc.xlayer.tech',
  explorer: (env.VITE_XLAYER_EXPLORER?.trim() || 'https://www.oklink.com/xlayer').replace(/\/$/, ''),
  /** TapeOut processor factory on X Layer (TapeKit kernel/src/config.js, verified on chain 2026-12-02). */
  factory: '0x1f09daefa827f02cbb40967cc91b259763760761' as const,
}

export const TAPEOUT = {
  processor: addr(env.VITE_TAPEOUT_PROCESSOR),
  circuitId: id(env.VITE_TAPEOUT_CIRCUIT_ID),
  /** Optional: the tape-out transaction hash, only used for the explorer link. */
  tapeoutTx: env.VITE_TAPEOUT_TX && /^0x[0-9a-fA-F]{64}$/.test(env.VITE_TAPEOUT_TX.trim()) ? env.VITE_TAPEOUT_TX.trim() : null,
}

/** True when pointed at scripts/rehearsal-rpc.mjs (simulated tape-out on real X Layer state). */
export const isRehearsalRpc = () => /\/\/(127\.0\.0\.1|localhost)[:/]/.test(XLAYER.rpc)

export const onChainConfigured = () => !!(TAPEOUT.processor && TAPEOUT.circuitId !== null)

export const explorerAddress = (a: string) => `${XLAYER.explorer}/address/${a}`
export const explorerTx = (h: string) => `${XLAYER.explorer}/tx/${h}`
