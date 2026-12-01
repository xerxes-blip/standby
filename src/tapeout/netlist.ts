/**
 * TapeOut netlist toolkit (no dependencies, runs in the browser and in Node).
 *
 * Format, as used by tapeout.net and the on-chain Circuits contract
 * (`tapeout(bytes nl, uint32 nIn, uint32 nOut)`, `eval(uint256 id, bytes inputs)`):
 *
 *  - Signals are numbered: 0 = constant 0, 1 = constant 1, 2..2+nIn-1 = input pins,
 *    then every element appends one new signal in order.
 *  - NAND  = byte 0x00, then u24 a, u24 b (big-endian signal indexes)  -> 7 bytes
 *  - LATCH = byte 0x01, then u24 d                                       -> 4 bytes (not used here)
 *  - An element may only read signals that already exist (no forward references).
 *  - The circuit's outputs are the LAST nOut signals, in order (out0 first).
 *  - `eval` inputs/outputs are bit-packed LSB-first: bit i lives in byte i>>3, bit (i&7).
 */

export const OP_NAND = 0
export const OP_LATCH = 1

export interface NandGate { a: number; b: number; out: number; name?: string }

export class NetlistBuilder {
  readonly nIn: number
  readonly gates: NandGate[] = []
  private next: number
  constructor(nIn: number) {
    this.nIn = nIn
    this.next = 2 + nIn
  }
  get ZERO() { return 0 }
  get ONE() { return 1 }
  input(i: number): number {
    if (i < 0 || i >= this.nIn) throw new RangeError(`input ${i} out of range`)
    return 2 + i
  }
  nand(a: number, b: number, name?: string): number {
    if (a >= this.next || b >= this.next) throw new Error('forward reference')
    const out = this.next++
    this.gates.push({ a, b, out, name })
    return out
  }
  not(x: number, name?: string) { return this.nand(x, x, name) }
  /** Highest signal index so far (the last gate's output). */
  get last() { return this.next - 1 }
  encode(): Uint8Array {
    return encodeNands(this.gates)
  }
}

export function encodeNands(gates: { a: number; b: number }[]): Uint8Array {
  const out = new Uint8Array(gates.length * 7)
  gates.forEach((g, i) => {
    const o = i * 7
    out[o] = OP_NAND
    out[o + 1] = (g.a >>> 16) & 255; out[o + 2] = (g.a >>> 8) & 255; out[o + 3] = g.a & 255
    out[o + 4] = (g.b >>> 16) & 255; out[o + 5] = (g.b >>> 8) & 255; out[o + 6] = g.b & 255
  })
  return out
}

export interface DecodedNetlist { nIn: number; nOut: number; gates: { op: number; a: number; b: number }[]; nSignals: number }

/** Independent decoder (mirrors tapeout.net's parser). Rejects LATCH/REF since STANDBY's policy is purely combinational. */
export function decodeNetlist(bytes: Uint8Array, nIn: number, nOut: number): DecodedNetlist {
  const gates: { op: number; a: number; b: number }[] = []
  let p = 0
  let next = 2 + nIn
  const u24 = () => {
    if (p + 3 > bytes.length) throw new Error(`netlist truncated at byte ${p}`)
    const v = (bytes[p] << 16) | (bytes[p + 1] << 8) | bytes[p + 2]
    p += 3
    return v
  }
  while (p < bytes.length) {
    const op = bytes[p++]
    if (op !== OP_NAND) throw new Error(`unsupported opcode 0x${op.toString(16)} at byte ${p - 1}`)
    const a = u24(), b = u24()
    if (a >= next || b >= next) throw new Error(`NAND@${next} reads a future signal`)
    gates.push({ op, a, b })
    next++
  }
  if (nOut > gates.length + nIn + 2) throw new Error('more outputs than signals')
  return { nIn, nOut, gates, nSignals: next }
}

/** Evaluate a combinational netlist exactly like the chain does. `inputs` are 0/1 per pin. */
export function simulate(net: DecodedNetlist, inputs: ArrayLike<number>): Uint8Array {
  const s = new Uint8Array(net.nSignals)
  s[0] = 0
  s[1] = 1
  for (let i = 0; i < net.nIn; i++) s[2 + i] = inputs[i] ? 1 : 0
  let k = 2 + net.nIn
  for (const g of net.gates) s[k++] = s[g.a] & s[g.b] ? 0 : 1
  return s.slice(net.nSignals - net.nOut)
}

export function packBits(bits: ArrayLike<number>): Uint8Array {
  const out = new Uint8Array(Math.ceil(bits.length / 8))
  for (let i = 0; i < bits.length; i++) if (bits[i]) out[i >> 3] |= 1 << (i & 7)
  return out
}

export function unpackBits(bytes: ArrayLike<number>, n: number): Uint8Array {
  const out = new Uint8Array(n)
  for (let i = 0; i < n; i++) out[i] = ((bytes[i >> 3] ?? 0) >> (i & 7)) & 1
  return out
}

export const toHex = (b: Uint8Array) => '0x' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
export function fromHex(h: string): Uint8Array {
  const s = h.replace(/^0x/, '')
  if (s.length % 2) throw new Error('odd hex')
  const out = new Uint8Array(s.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16)
  return out
}
