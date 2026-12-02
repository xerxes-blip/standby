import { describe, expect, it } from 'vitest'
import { isHexLine, markWraps, wrapSegments } from '../src/lib/softBreak'

describe('soft wrap of hosts, hex and addresses', () => {
  it('wraps hostnames after hyphens and dots, never mid-letter', () => {
    expect(markWraps('metamask-wallet-support.com')).toBe('metamask-|wallet-|support.|com')
    expect(markWraps('standby-titan.vercel.app')).toBe('standby-|titan.|vercel.|app')
    expect(markWraps('https://app.uniswap.org/swap')).toBe('https://|app.|uniswap.|org/|swap')
  })
  it('groups 0x addresses and bare hex every 4 digits after 0x', () => {
    expect(markWraps('0x526B96238cc418d909005e2E2D79e327da4BD0f7')).toBe('0x|526B|9623|8cc4|18d9|0900|5e2E|2D79|e327|da4B|D0f7')
    expect(markWraps('0x095ea7b3')).toBe('0x|095e|a7b3')
  })
  it('keeps short ordinary words in one piece', () => {
    expect(markWraps('Yes (https)')).toBe('Yes (https)')
    expect(markWraps('Looks safe')).toBe('Looks safe')
  })
  it('preserves newlines in multi-line values', () => {
    expect(wrapSegments('https://a.com\nhttps://b.com').join('')).toBe('https://a.com\nhttps://b.com')
    expect(markWraps('https://a.com\nhttps://b.com')).toBe('https://|a.|com\nhttps://|b.|com')
  })
  it('treats 0x addresses as single-line hex', () => {
    expect(isHexLine('0x526B96238cc418d909005e2E2D79e327da4BD0f7')).toBe(true)
    expect(isHexLine('metamask-wallet-support.com')).toBe(false)
    expect(isHexLine('Yes (https)')).toBe(false)
  })
  it('does not invent characters — joining segments recovers the original', () => {
    const samples = [
      'metamask-wallet-support.com',
      '0x526B96238cc418d909005e2E2D79e327da4BD0f7',
      'https://metamask-wallet-support.com/connect-wallet',
      'standby-titan.vercel.app  (xn--pypal-4ve.com)',
      '0x095ea7b3' + '0'.repeat(64) + 'f'.repeat(64),
    ]
    for (const s of samples) expect(wrapSegments(s).join('')).toBe(s)
  })
})
