import { describe, expect, it } from 'vitest'
import { analyzeFile, detectMagic, listZipEntries, sha256Hex } from '../src/engine'

const enc = (s: string) => new TextEncoder().encode(s)
const MZ = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03])
const PDF = enc('%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj')
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])

function zip(names: string[]): Uint8Array {
  const chunks: number[] = []
  for (const n of names) {
    const nb = enc(n)
    const h = new Uint8Array(30)
    const dv = new DataView(h.buffer)
    dv.setUint32(0, 0x04034b50, true)
    dv.setUint32(18, 1, true) // compressed size
    dv.setUint16(26, nb.length, true)
    chunks.push(...h, ...nb, 0x41)
  }
  return new Uint8Array(chunks)
}

const ids = (name: string, bytes: Uint8Array) => analyzeFile({ name, size: bytes.length, bytes }).findings.map((f) => f.id)

describe('detectMagic', () => {
  it('recognises formats', () => {
    expect(detectMagic(MZ)).toBe('exe')
    expect(detectMagic(PDF)).toBe('pdf')
    expect(detectMagic(PNG)).toBe('png')
    expect(detectMagic(zip(['a.txt']))).toBe('zip')
  })
})

describe('analyzeFile', () => {
  it('flags double extensions as danger', () => {
    const r = analyzeFile({ name: 'Invoice_2026.pdf.exe', size: 5, bytes: MZ })
    expect(r.findings.map((f) => f.id)).toEqual(expect.arrayContaining(['double-ext', 'executable']))
    expect(r.verdict).toBe('danger')
  })
  it('flags programs disguised as documents via magic bytes', () => {
    const r = analyzeFile({ name: 'statement.pdf', size: 5, bytes: MZ })
    expect(r.findings.map((f) => f.id)).toContain('magic-mismatch')
    expect(r.verdict).toBe('danger')
  })
  it('flags macro documents', () => {
    expect(ids('budget.xlsm', zip(['xl/vbaProject.bin']))).toEqual(expect.arrayContaining(['macro-doc', 'zip-macro']))
  })
  it('lists archives and flags executables inside', () => {
    const r = analyzeFile({ name: 'photos.zip', size: 100, bytes: zip(['img1.jpg', 'setup.exe']) })
    expect(r.findings.map((f) => f.id)).toEqual(expect.arrayContaining(['archive', 'zip-exec']))
    expect(r.verdict).toBe('danger')
  })
  it('flags RTLO trick', () => {
    expect(ids('report\u202Efdp.exe', MZ)).toContain('rtlo')
  })
  it('flags PDF auto-run JavaScript', () => {
    expect(ids('doc.pdf', enc('%PDF-1.4 /OpenAction 2 0 R /JavaScript (app.alert(1))'))).toContain('pdf-active')
  })
  it('passes normal files', () => {
    expect(analyzeFile({ name: 'cat.png', size: 10, bytes: PNG }).verdict).toBe('safe')
    expect(analyzeFile({ name: 'cv.pdf', size: PDF.length, bytes: PDF }).verdict).toBe('safe')
  })
  it('lists zip entries', () => {
    expect(listZipEntries(zip(['a.txt', 'b/c.js']))).toEqual(['a.txt', 'b/c.js'])
  })
  it('hashes with SHA-256', async () => {
    expect(await sha256Hex(enc('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
})
