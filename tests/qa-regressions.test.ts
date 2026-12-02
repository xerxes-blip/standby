// Regression tests for bugs found in the Dec 2026 QA pass. Each block names the bug it pins down.
import { encodeFunctionData, parseAbi } from 'viem'
import { beforeEach, describe, expect, it } from 'vitest'
import { checkLink, checkWallet, MAX_UINT256, scanMessage } from '../src/engine'
import { isOtpNotice } from '../src/engine/message'
import { cleanUrlInput, mixedScript } from '../src/engine/link'
import { decodeMulticallInner } from '../src/engine/wallet'
import { checkOnchainAnswer, combinedVerdict, extractFlags, simulatePolicy, withDeadline } from '../src/tapeout'

const ids = (r: { findings: { id: string; severity: string }[] }) => r.findings.filter((f) => f.severity !== 'info').map((f) => f.id)
const finalVerdict = (r: Parameters<typeof extractFlags>[0] & { verdict: 'safe' | 'caution' | 'danger' }) => combinedVerdict(r.verdict, simulatePolicy(extractFlags(r).bits).verdict)
const DRAINER = '0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0'
const ERC = parseAbi(['function approve(address,uint256)', 'function setApprovalForAll(address,bool)', 'function deposit()', 'function multicall(bytes[])', 'function multicall(uint256,bytes[])'])

describe('link checker', () => {
  it('strips tab/CR/LF like browsers do, so "java\\nscript:" is still caught', () => {
    for (const s of ['java\nscript:alert(1)', 'jav\tascript:alert(1)', '\u200bjavascript:alert(1)', ' \r\njavascript:alert(1)']) {
      expect(checkLink(s).verdict).toBe('danger')
      expect(ids(checkLink(s))).toContain('script-scheme')
    }
    expect(cleanUrlInput('  https://exa\nmple.com/\t ')).toBe('https://example.com/')
  })
  it('never shows a green verdict for input it cannot read', () => {
    for (const s of ['https://', 'http://', '::::', 'https://[nope']) {
      const r = checkLink(s)
      expect(r.verdict).toBe('caution')
      expect(r.summary).toMatch(/couldn't read/)
    }
  })
  it('does not treat mailto: addresses as an "@" trick', () => {
    expect(ids(checkLink('mailto:hello@example.com'))).not.toContain('at-sign')
    expect(ids(checkLink('https://google.com@evil.com'))).toContain('at-sign')
  })
  it('catches OKX look-alikes (3-letter brand) without hitting words that merely contain it', () => {
    for (const s of ['https://okx-wallet.com', 'https://web3-okx.com', 'https://okx.claim-now.io', 'okx.io']) expect(checkLink(s).verdict).toBe('danger')
    expect(checkLink('https://tokxy.com').verdict).toBe('safe')
  })
  it('has no false positives on everyday official sites', () => {
    for (const s of ['google.com', 'https://www.gtbank.com', 'https://metamask.io', 'https://x.com/Xerxes_sama', 'https://okx.com', 'https://web3.okx.com/xlayer/build-x-series',
      'https://www.oklink.com/xlayer/tx/0xd20e', 'https://www.tapeout.net/', 'https://github.com/xerxes-blip/standby', 'https://vercel.app', 'https://login.microsoftonline.com', 'GOOGLE.COM', 'https://google.com.']) {
      expect(finalVerdict(checkLink(s)), s).toBe('safe')
    }
  })
  it('treats single-script international names as caution, mixed-script or brand look-alikes as danger', () => {
    expect(checkLink('https://münchen.de').verdict).toBe('caution')
    expect(checkLink('https://例え.jp').verdict).toBe('caution')
    expect(checkLink('https://pаypal.com').verdict).toBe('danger')
    expect(mixedScript('pаypal')).toBe(true)
    expect(mixedScript('münchen')).toBe(false)
  })
})

describe('message scanner', () => {
  it('does not flag a normal bank OTP delivery that says "do not share"', () => {
    for (const m of ['Your OTP is 123456. Do not share it with anyone.', 'Your verification code is 5521. Never share this code with anyone, including GTBank staff.']) {
      expect(isOtpNotice(m)).toBe(true)
      expect(scanMessage(m).verdict).toBe('safe')
    }
  })
  it('still flags OTP requests, including mixed notice + request and Pidgin', () => {
    for (const m of ['Your OTP is 4821. Do not share it. Kindly reply with the code to confirm.', 'Abeg send me the code wey dem send your phone, na mistake o.', 'Hi, I sent my code to your number by mistake, please send it to me']) {
      expect(ids(scanMessage(m))).toContain('otp-request')
      expect(finalVerdict(scanMessage(m))).toBe('danger')
    }
  })
})

describe('wallet checker', () => {
  const approve = encodeFunctionData({ abi: ERC, functionName: 'approve', args: [DRAINER, MAX_UINT256] })
  it('decodes upper-case calldata (0X…)', () => {
    expect(ids(checkWallet({ request: approve.toUpperCase() }))).toContain('unlimited-approval')
  })
  it('flags truncated / odd-length / selector-only calldata instead of saying "Looks OK"', () => {
    for (const r of [approve.slice(0, -1), approve.slice(0, 80), '0x095ea7b3']) {
      const res = checkWallet({ request: r })
      expect(ids(res)).toContain('malformed-data')
      expect(res.verdict).not.toBe('safe')
    }
  })
  it('says it could not read garbage instead of "Looks OK"', () => {
    for (const r of ['{garbage', 'null', '[1,2,3]', '{"data":null}', '{"data":123}', '{"to":{},"data":[]}']) {
      const res = checkWallet({ request: r })
      expect(res.verdict, r).toBe('caution')
      expect(ids(res)).toContain('no-decode')
    }
  })
  it('looks inside multicall bundles for hidden approvals', () => {
    const nft = encodeFunctionData({ abi: ERC, functionName: 'setApprovalForAll', args: [DRAINER, true] })
    const wrap = encodeFunctionData({ abi: ERC, functionName: 'deposit' })
    const mc1 = encodeFunctionData({ abi: ERC, functionName: 'multicall', args: [[wrap, approve]] })
    const mc2 = encodeFunctionData({ abi: ERC, functionName: 'multicall', args: [123n, [wrap, nft]] })
    const nested = encodeFunctionData({ abi: ERC, functionName: 'multicall', args: [[mc2]] })
    expect(decodeMulticallInner(mc1.slice(2))).toHaveLength(2)
    expect(ids(checkWallet({ request: mc1 }))).toContain('unlimited-approval')
    expect(ids(checkWallet({ request: mc2 }))).toContain('approval-for-all')
    expect(ids(checkWallet({ request: nested }))).toContain('approval-for-all')
    expect(checkWallet({ request: mc1 }).details?.['Bundled steps']).toMatch(/deposit[\s\S]*approve/)
  })
  it('never throws on hostile multicall offsets', () => {
    const bad = '0xac9650d8' + 'f'.repeat(64) + '0'.repeat(64)
    expect(() => checkWallet({ request: bad })).not.toThrow()
    expect(decodeMulticallInner(bad.slice(2))).toEqual([])
  })
  it('treats an unlimited amount anywhere in a Permit2 PermitBatch as unlimited', () => {
    const td = { primaryType: 'PermitBatch', domain: { name: 'Permit2' }, message: { details: [{ token: '0x1', amount: '5' }, { token: '0x2', amount: '1461501637330902918203684832716283019655932542975' }], spender: DRAINER } }
    expect(checkWallet({ request: JSON.stringify(td) }).findings.find((f) => f.id === 'permit')?.severity).toBe('high')
  })
  it('does not flag a normal 12-word English sentence as a recovery phrase', () => {
    expect(ids(checkWallet({ request: 'The quick brown fox jumps over the lazy dog and then runs away' }))).not.toContain('seed-pasted')
  })
})

describe('TapeOut on-chain answer', () => {
  it('only accepts a well-formed eval() byte equal to the published gates', () => {
    expect(checkOnchainAnswer(Uint8Array.of(3), 3).ok).toBe(true)
    expect(checkOnchainAnswer(Uint8Array.of(0), 3).ok).toBe(false) // lying RPC: "safe" for a block
    expect(checkOnchainAnswer(new Uint8Array(), 0).ok).toBe(false) // empty 0x
    expect(checkOnchainAnswer(Uint8Array.of(2), 2).ok).toBe(false) // impossible output
    expect(checkOnchainAnswer(Uint8Array.of(0x81), 1).ok).toBe(false)
    expect(checkOnchainAnswer(Uint8Array.of(1, 0), 1).ok).toBe(false)
  })
  it('gives up on a hung RPC instead of leaving the alert pending', async () => {
    await expect(withDeadline(new Promise(() => {}), 30)).rejects.toThrow(/no answer/)
    await expect(withDeadline(Promise.resolve(7), 30)).resolves.toBe(7)
  })
})

describe('local storage hardening', () => {
  const store = new Map<string, string>()
  beforeEach(() => {
    store.clear()
    const g = globalThis as unknown as Record<string, unknown>
    g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), clear: () => store.clear() }
    g.window = Object.assign(new EventTarget(), { localStorage: g.localStorage })
  })
  it('survives corrupted or tampered values', async () => {
    const s = await import('../src/lib/storage')
    for (const bad of ['{"a":1}', '[null]', 'not json', '"str"', '[{"id":"1"}]', '[{"id":"x","at":"nope","kind":"link","input":null,"verdict":"weird","score":5,"summary":null}]', '[{"id":"a","at":1e300,"kind":"link","input":5,"verdict":"safe","score":"x","summary":7}]']) {
      store.set('standby.history.v1', bad); store.set('standby.waitlist.v1', bad); store.set('standby.voice.v1', bad)
      const h = s.getHistory(), w = s.getWaitlist()
      expect(Array.isArray(h)).toBe(true)
      expect(Array.isArray(w)).toBe(true)
      for (const e of h) { expect(typeof e.summary).toBe('string'); expect(['safe', 'caution', 'danger']).toContain(e.verdict) }
      for (const e of w) expect(Array.isArray(e.threats)).toBe(true)
      expect(() => s.waitlistCsv(w)).not.toThrow()
      expect(typeof s.getVoiceOn()).toBe('boolean')
    }
  })
  it('dedupes ids and caps oversized history', async () => {
    const s = await import('../src/lib/storage')
    store.set('standby.history.v1', JSON.stringify(Array(5000).fill({ id: 'same', at: 1, kind: 'link', input: 'x', verdict: 'safe', score: 0, summary: 'ok' })))
    const h = s.getHistory()
    expect(h.length).toBe(200)
    expect(new Set(h.map((e) => e.id)).size).toBe(200)
  })
  it('redacts seeds/keys even if they were planted directly in storage', async () => {
    const s = await import('../src/lib/storage')
    store.set('standby.history.v1', JSON.stringify([{ id: '1', at: 1, kind: 'wallet', input: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about', verdict: 'danger', score: 100, summary: 'x' }]))
    expect(s.getHistory()[0].input).not.toMatch(/abandon/)
  })
  it('stores the final verdict the user saw (stricter of engine and policy)', async () => {
    const s = await import('../src/lib/storage')
    const r = checkLink('https://xerxes.github.io') // engine: safe (low finding), policy: WARN
    expect(r.verdict).toBe('safe')
    s.addHistory('link', 'https://xerxes.github.io', ...s.finalForHistory(r))
    expect(s.getHistory()[0].verdict).toBe('caution')
    expect(s.getHistory()[0].summary).toMatch(/^Caution: policy circuit flags this/)
  })
  it('neutralises spreadsheet formulas in the CSV export', async () => {
    const s = await import('../src/lib/storage')
    const csv = s.waitlistCsv([{ id: '1', at: 0, email: '=HYPERLINK("http://evil","x")', group: 'banking', threats: ['+cmd'], threatsOther: '-2+3', currentProtection: '@SUM(1)', wish: 'a\r\nb, "q"' }])
    const row = csv.split('\r\n')[1]
    expect(row).not.toMatch(/(^|,)"?[=+\-@]/)
    expect(row).toContain(`"'=HYPERLINK(""http://evil"",""x"")"`)
    expect(s.csvCell('plain')).toBe('plain')
  })
})

describe('fallback note', () => {
  it('shows one short line, never the RPC URL or request body', async () => {
    const { shortError } = await import('../src/tapeout')
    const e = Object.assign(new Error('HTTP request failed.\n\nURL: https://rpc.xlayer.tech/\nRequest body: {"method":"eth_call"}'), { shortMessage: 'HTTP request failed.' })
    expect(shortError(e)).toBe('HTTP request failed')
    expect(shortError(new Error('line one\nRequest body: secret'))).toBe('line one')
    expect(shortError(null)).toBe('unknown error')
  })
})

describe('trust list: STANDBY rates its own site as official', () => {
  it('rates standby-titan.vercel.app Safe, but keeps the free-hosting rule for other free hosts', async () => {
    const { finalVerdictFor } = { finalVerdictFor: (u: string) => finalVerdict(checkLink(u)) }
    for (const u of ['https://standby-titan.vercel.app', 'https://standby-titan.vercel.app/#/tapeout', 'standby-titan.vercel.app', 'https://STANDBY-TITAN.vercel.app/scan']) {
      const r = checkLink(u)
      expect(ids(r), u).toEqual([])
      expect(finalVerdictFor(u), u).toBe('safe')
      expect(r.summary).toMatch(/official STANDBY/)
    }
    for (const u of ['https://xerxes.github.io', 'https://someone.vercel.app', 'https://x.netlify.app', 'https://x.pages.dev']) expect(ids(checkLink(u)), u).toContain('free-hosting')
  })
  it('does not trust look-alikes of the STANDBY name', () => {
    for (const u of ['https://standby-titan.netlify.app', 'https://standby-titan.com', 'https://standby-titan.vercel.app.evil.xyz', 'https://standby-titan.vercel.app@evil.xyz']) expect(finalVerdict(checkLink(u)), u).not.toBe('safe')
  })
  it('trusts the exact origin it is served from, never the shared suffix', async () => {
    const { registerSelfHost } = await import('../src/engine')
    registerSelfHost('example-clone.vercel.app'); registerSelfHost('vercel.app'); registerSelfHost('localhost'); registerSelfHost('127.0.0.1')
    expect(ids(checkLink('https://standby.example-clone.vercel.app'))).toEqual([])
    expect(ids(checkLink('https://other.vercel.app'))).toContain('free-hosting')
    expect(ids(checkLink('http://127.0.0.1:3000'))).toContain('ip-host')
  })
})
