/**
 * Word-break opportunities for long hosts, paths, hex and addresses.
 * Wraps after punctuation (so "support.com" stays together) or every 4 hex digits,
 * never mid-letter with a gap that looks like a typo. <wbr> does not appear in copy-paste.
 */
const PUNCT = /[.\-/:@?&=_#%+,]/
const HEX_TOKEN = /^(?:0x[0-9a-fA-F]*|[0-9a-fA-F]+)$/i
const HEX_BODY = /^[0-9a-fA-F]{12,}$/
const LONG_TOKEN = /^[A-Za-z0-9]{16,}$/

function chunk(s: string, n: number): string[] {
  const out: string[] = []
  for (let i = 0; i < s.length; i += n) out.push(s.slice(i, i + n))
  return out
}

/** Segments of `text` in display order. A wrap is allowed after each segment except the last. */
export function wrapSegments(text: string): string[] {
  const segs: string[] = []
  const re = /0x[0-9a-fA-F]+|[A-Za-z0-9]+|[^A-Za-z0-9]+/g
  for (const m of text.match(re) ?? [text]) {
    if (/^0x[0-9a-fA-F]+$/i.test(m)) {
      segs.push('0x', ...chunk(m.slice(2), 4))
    } else if (HEX_BODY.test(m) && HEX_TOKEN.test(m)) {
      segs.push(...chunk(m, 4))
    } else if (LONG_TOKEN.test(m)) {
      segs.push(...chunk(m, 8))
    } else {
      segs.push(m)
    }
  }
  return segs
}

export function allowsWrapAfter(seg: string, next?: string): boolean {
  if (next === undefined) return false
  if (PUNCT.test(seg[seg.length - 1] ?? '')) return true
  if (HEX_TOKEN.test(seg) && HEX_TOKEN.test(next)) return true
  if (/^[A-Za-z0-9]{4,}$/.test(seg) && /^[A-Za-z0-9]{4,}$/.test(next)) return true
  return false
}

/** Visual form used in tests: a "|" marks each wrap opportunity. */
export function markWraps(text: string): string {
  const segs = wrapSegments(text)
  return segs.map((s, i) => s + (allowsWrapAfter(s, segs[i + 1]) ? '|' : '')).join('')
}

/** A single hex string or 0x address — wrapping mid-digit looks like a typo, so these scroll on one line. */
export function isHexLine(text: string): boolean {
  return /^(0x)?[0-9a-fA-F]{12,}$/.test(text.trim())
}
