import { describe, expect, it } from 'vitest'
import { checkLink } from '../src/engine'

const v = (u: string) => checkLink(u).verdict
describe('bug check 2026-12-03 link regressions', () => {
  it('drainer bait word in the domain on a cheap TLD is danger, not just caution', () => {
    for (const u of ['https://connect-wallet-verify.xyz/approve', 'https://revoke-cash-claim.xyz', 'https://tapeout-airdrop.xyz', 'https://xlayer-claim.top', 'https://pancakeswap-airdrop.top']) expect(v(u), u).toBe('danger')
  })
  it('open-redirect params to another site are flagged, even on a trusted host', () => {
    expect(v('https://www.google.com/url?q=https://evil.top')).toBe('caution')
    expect(v('https://example.com/redirect?url=https://evil.top/claim')).not.toBe('safe')
  })
  it('redirects between two official sites are not flagged', () => {
    expect(v('https://accounts.google.com/signin?continue=https://www.youtube.com/')).toBe('safe')
    expect(v('https://www.google.com/search?q=https://github.com')).toBe('safe')
  })
  it('github typosquats are caught, real github and github.io pages are unchanged', () => {
    expect(v('https://githhub.com')).toBe('danger')
    expect(v('https://github.com/xerxes-blip/standby')).toBe('safe')
    expect(v('https://xerxes.github.io')).toBe('safe')
  })
  it('real safe sites stay safe', () => {
    for (const u of ['okx.com', 'web3.okx.com', 'https://web3.okx.com/xlayer/build-x-series', 'x.com', 'tapeout.net', 'oklink.com', 'uniswap.org', 'coinbase.com', 'https://en.wikipedia.org/wiki/Phishing', 'https://www.irs.gov/', 'https://standby-titan.vercel.app/#/scan/link']) expect(v(u), u).toBe('safe')
  })
})

describe('long official URLs', () => {
  it('a normal long Google/Docs-style link on an official domain stays safe', () => {
    expect(v('https://www.google.com/search?q=' + 'usdt+price+today+'.repeat(14))).toBe('safe')
    expect(v('https://example-unknown-site.com/' + 'a'.repeat(200))).not.toBe('danger')
  })
})

import { evaluatePolicy } from '../src/tapeout'
describe('policy circuit sees the new findings', () => {
  it('redirect-param raises the DISGUISE flag so the policy warns', async () => {
    const r = checkLink('https://www.google.com/url?q=https://evil.top')
    expect((await evaluatePolicy(r)).verdict).not.toBe('safe')
  })
})
