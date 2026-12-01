import { describe, expect, it } from 'vitest'
import { checkNetwork, checkWallet, decodeCalldata } from '../src/engine'

const pad = (hex: string) => hex.replace(/^0x/, '').padStart(64, '0')
const SPENDER = '0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0'
const MAX = 'f'.repeat(64)
const approveMax = '0x095ea7b3' + pad(SPENDER) + MAX
const approveSmall = '0x095ea7b3' + pad('0x000000000022d473030f116ddee9f6b43ac78ba3') + pad('0x3e8')
const approvalForAll = '0xa22cb465' + pad(SPENDER) + pad('0x1')
const revokeAll = '0xa22cb465' + pad(SPENDER) + pad('0x0')

describe('decodeCalldata', () => {
  it('decodes approve', () => {
    const d = decodeCalldata(approveMax)!
    expect(d.name).toBe('approve')
    expect(d.args[0]).toBe(SPENDER)
    expect(d.args[1]).toBe((1n << 256n) - 1n)
  })
  it('handles unknown selectors', () => {
    expect(decodeCalldata('0xdeadbeef' + pad('0x1'))!.name).toBe('unknown')
  })
})

describe('checkWallet', () => {
  it('flags unlimited approval to an unknown spender', () => {
    const r = checkWallet({ request: approveMax })
    expect(r.findings.map((f) => f.id)).toEqual(expect.arrayContaining(['unlimited-approval', 'spender-unknown']))
    expect(r.verdict).toBe('danger')
  })
  it('accepts JSON tx requests', () => {
    const r = checkWallet({ request: JSON.stringify({ to: '0xa0b8...', data: approveMax, value: '0x0' }) })
    expect(r.findings.map((f) => f.id)).toContain('unlimited-approval')
  })
  it('flags setApprovalForAll(true) but not false', () => {
    expect(checkWallet({ request: approvalForAll }).verdict).toBe('danger')
    expect(checkWallet({ request: revokeAll }).verdict).toBe('safe')
  })
  it('small approval to known spender is low risk', () => {
    const r = checkWallet({ request: approveSmall })
    expect(r.findings.map((f) => f.id)).toContain('spender-known')
    expect(r.verdict).toBe('safe')
  })
  it('flags off-chain Permit2 typed data', () => {
    const td = { primaryType: 'PermitSingle', domain: { name: 'Permit2' }, message: { details: { amount: '1461501637330902918203684832716283019655932542975' }, spender: SPENDER } }
    const r = checkWallet({ request: JSON.stringify(td) })
    expect(r.findings.map((f) => f.id)).toContain('permit')
    expect(r.verdict).toBe('danger')
  })
  it('flags transferFrom out of the user wallet', () => {
    const user = '0x1111111111111111111111111111111111111111'
    const data = '0x23b872dd' + pad(user) + pad(SPENDER) + pad('0x64')
    const r = checkWallet({ request: data, userAddress: user })
    expect(r.findings.find((f) => f.id === 'transfer-from')!.severity).toBe('high')
  })
  it('warns on pasted seed phrase', () => {
    const r = checkWallet({ request: 'legal winner thank year wave sausage worth useful legal winner thank yellow' })
    expect(r.findings[0].id).toBe('seed-pasted')
    expect(r.verdict).toBe('danger')
  })
  it('reads plain-language descriptions and checks the dApp URL', () => {
    const r = checkWallet({ request: 'Site says sign to claim my airdrop, then approve unlimited USDT', dappUrl: 'https://uniswap-claim.xyz' })
    const ids = r.findings.map((f) => f.id)
    expect(ids).toEqual(expect.arrayContaining(['unlimited-approval', 'claim-bait', 'site:lookalike']))
    expect(r.verdict).toBe('danger')
  })
})

describe('checkNetwork', () => {
  const base = { online: true, protocol: 'https:', isSecureContext: true, hostname: 'standby.app', connection: { type: 'wifi', effectiveType: '4g' } }
  it('home network is fine', () => {
    expect(checkNetwork(base).verdict).toBe('safe')
  })
  it('open public wifi + banking without VPN is caution or worse', () => {
    const r = checkNetwork(base, { publicWifi: true, noPassword: true, sensitiveTask: true })
    expect(['caution', 'danger']).toContain(r.verdict)
    expect(r.findings.map((f) => f.id)).toContain('sensitive-on-public')
  })
  it('evil twin + cert warnings is danger', () => {
    expect(checkNetwork(base, { duplicateName: true, certWarning: true }).verdict).toBe('danger')
  })
  it('always explains browser limits', () => {
    expect(checkNetwork(base).findings.map((f) => f.id)).toContain('browser-limits')
  })
})
