import { buildResult } from './scoring'
import type { Finding, ScanResult } from './types'

export interface FileInput {
  name: string
  size: number
  /** File contents (or at least the first few MB). Never leaves the device. */
  bytes: Uint8Array
  sha256?: string
}

const EXECUTABLE = new Set(['exe', 'scr', 'com', 'pif', 'bat', 'cmd', 'msi', 'msp', 'vbs', 'vbe', 'js', 'jse', 'wsf', 'wsh', 'ps1', 'psm1', 'hta', 'cpl', 'jar', 'lnk', 'reg', 'dll', 'sys', 'scf', 'gadget', 'application', 'msc', 'sh', 'command', 'run', 'bin', 'elf', 'appimage', 'xll', 'iqy', 'url', 'library-ms', 'chm'])
const INSTALLERS = new Set(['apk', 'xapk', 'apks', 'ipa', 'dmg', 'pkg', 'mpkg', 'app', 'deb', 'rpm', 'msix', 'appx', 'iso', 'img', 'vhd', 'vhdx'])
const MACRO_DOCS = new Set(['docm', 'dotm', 'xlsm', 'xltm', 'xlam', 'pptm', 'potm', 'ppam', 'ppsm', 'sldm'])
const LEGACY_OFFICE = new Set(['doc', 'dot', 'xls', 'xlt', 'ppt', 'pps', 'rtf'])
const ARCHIVES = new Set(['zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz', 'cab', 'ace', 'arj', 'lzh', 'z'])
const DOC_LIKE = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'rtf', 'jpg', 'jpeg', 'png', 'gif', 'webp', 'heic', 'mp3', 'mp4', 'mov', 'wav', 'csv', 'odt'])

export type Magic = 'exe' | 'elf' | 'macho' | 'zip' | 'pdf' | 'png' | 'jpg' | 'gif' | 'webp' | 'rar' | '7z' | 'gzip' | 'ole' | 'script' | 'rtf' | 'mp4' | 'mp3' | 'html' | 'unknown'

export function detectMagic(b: Uint8Array): Magic {
  const s = (n: number) => String.fromCharCode(...b.slice(0, n))
  const hex = (n: number) => Array.from(b.slice(0, n), (x) => x.toString(16).padStart(2, '0')).join('')
  if (b.length < 2) return 'unknown'
  if (b[0] === 0x4d && b[1] === 0x5a) return 'exe'
  if (hex(4) === '7f454c46') return 'elf'
  if (['feedface', 'feedfacf', 'cefaedfe', 'cffaedfe', 'cafebabe'].includes(hex(4))) return 'macho'
  if (hex(4) === '504b0304' || hex(4) === '504b0506') return 'zip'
  if (s(5) === '%PDF-') return 'pdf'
  if (hex(8) === '89504e470d0a1a0a') return 'png'
  if (hex(3) === 'ffd8ff') return 'jpg'
  if (s(4) === 'GIF8') return 'gif'
  if (s(4) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return 'webp'
  if (s(4) === 'Rar!') return 'rar'
  if (hex(6) === '377abcaf271c') return '7z'
  if (hex(2) === '1f8b') return 'gzip'
  if (hex(8) === 'd0cf11e0a1b11ae1') return 'ole'
  if (s(2) === '#!') return 'script'
  if (s(5) === '{\\rtf') return 'rtf'
  if (String.fromCharCode(...b.slice(4, 8)) === 'ftyp') return 'mp4'
  if (s(3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'mp3'
  const head = s(Math.min(64, b.length)).trimStart().toLowerCase()
  if (head.startsWith('<!doctype html') || head.startsWith('<html') || head.startsWith('<script')) return 'html'
  return 'unknown'
}

/** Which magic types are expected for an extension. */
const EXPECTED: Record<string, Magic[]> = {
  pdf: ['pdf'], png: ['png'], jpg: ['jpg'], jpeg: ['jpg'], gif: ['gif'], webp: ['webp'],
  docx: ['zip'], xlsx: ['zip'], pptx: ['zip'], docm: ['zip'], xlsm: ['zip'], pptm: ['zip'], odt: ['zip'],
  zip: ['zip'], apk: ['zip'], jar: ['zip'], ipa: ['zip'], rar: ['rar'], '7z': ['7z'], gz: ['gzip'], tgz: ['gzip'],
  doc: ['ole', 'rtf'], xls: ['ole'], ppt: ['ole'], msi: ['ole'], rtf: ['rtf'],
  exe: ['exe'], dll: ['exe'], scr: ['exe'], mp4: ['mp4'], mov: ['mp4'], m4a: ['mp4'], mp3: ['mp3'], html: ['html'], htm: ['html'],
}

const EXEC_MAGIC: Magic[] = ['exe', 'elf', 'macho', 'script']

export function splitName(name: string): { base: string; ext: string; exts: string[] } {
  const clean = name.replace(/[\u202a-\u202e\u2066-\u2069]/g, '').trim()
  const parts = clean.split('.')
  const exts = parts.length > 1 ? parts.slice(1).map((p) => p.toLowerCase().trim()) : []
  return { base: parts[0], ext: exts[exts.length - 1] ?? '', exts }
}

/** Walk ZIP local file headers to list entry names (works for the first part of the file). */
export function listZipEntries(b: Uint8Array, max = 200): string[] {
  const names: string[] = []
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength)
  for (let i = 0; i + 30 < b.length && names.length < max; ) {
    if (dv.getUint32(i, true) !== 0x04034b50) {
      i++
      continue
    }
    const compSize = dv.getUint32(i + 18, true)
    const nameLen = dv.getUint16(i + 26, true)
    const extraLen = dv.getUint16(i + 28, true)
    const nameBytes = b.slice(i + 30, i + 30 + nameLen)
    names.push(new TextDecoder().decode(nameBytes))
    const next = i + 30 + nameLen + extraLen + compSize
    i = compSize > 0 && next > i ? next : i + 30 + nameLen
  }
  return names
}

function textContains(b: Uint8Array, needles: string[]): string[] {
  // Latin1 decode so binary-safe substring search works.
  let s = ''
  const lim = Math.min(b.length, 8 * 1024 * 1024)
  for (let i = 0; i < lim; i += 8192) s += String.fromCharCode(...b.subarray(i, Math.min(lim, i + 8192)))
  return needles.filter((n) => s.includes(n))
}

export function analyzeFile(input: FileInput): ScanResult {
  const f: Finding[] = []
  const { name, size, bytes } = input
  const { ext, exts } = splitName(name)
  const magic = detectMagic(bytes)

  if (/[\u202a-\u202e\u2066-\u2069]/.test(name)) {
    f.push({ id: 'rtlo', severity: 'critical', title: 'File name uses a hidden trick character', detail: 'It contains an invisible character that reverses text, so "harmless.pdf" could really be a program.' })
  }
  if (exts.length >= 2) {
    const prev = exts[exts.length - 2]
    if (DOC_LIKE.has(prev) && (EXECUTABLE.has(ext) || INSTALLERS.has(ext))) {
      f.push({ id: 'double-ext', severity: 'critical', title: `Disguised as a .${prev} but is really a .${ext}`, detail: `The name "${name}" uses a double ending. Your device would run it as a program, not open it as a document.` })
    }
  }
  if (/\s{4,}\.\w+$/.test(name) || /\.{2,}\w+$/.test(name)) {
    f.push({ id: 'padded-name', severity: 'medium', title: 'File name is padded to hide its real ending', detail: 'Lots of spaces or dots before the ending can push the real type out of view.' })
  }
  if (EXECUTABLE.has(ext)) {
    f.push({ id: 'executable', severity: 'high', title: `This is a program or script (.${ext})`, detail: 'Opening it runs code on your device. Only open programs you downloaded yourself from the official source.' })
  } else if (INSTALLERS.has(ext)) {
    f.push({ id: 'installer', severity: 'medium', title: `This is an app installer or disk image (.${ext})`, detail: ext.startsWith('apk') ? 'Apps from outside the Play Store are a common way to steal banking and wallet details.' : 'Install apps only from official app stores or the maker\'s own website.' })
  } else if (MACRO_DOCS.has(ext)) {
    f.push({ id: 'macro-doc', severity: 'high', title: `Office file that can contain macros (.${ext})`, detail: 'Macros are small programs inside documents. If it asks you to "Enable content", don\'t.' })
  } else if (LEGACY_OFFICE.has(ext)) {
    f.push({ id: 'legacy-office', severity: 'low', title: `Older Office format (.${ext})`, detail: 'These can carry macros. Never click "Enable content" or "Enable editing" on a file you weren\'t expecting.' })
  } else if (ARCHIVES.has(ext)) {
    f.push({ id: 'archive', severity: 'low', title: `Compressed archive (.${ext})`, detail: 'Archives can hide other files inside. Check what\'s inside before opening anything.' })
  } else if (ext === 'html' || ext === 'htm' || ext === 'svg' || ext === 'shtml') {
    f.push({ id: 'html-attachment', severity: 'medium', title: 'Web page saved as a file', detail: 'HTML/SVG attachments are often fake login pages that send your password to scammers.' })
  } else if (!ext) {
    f.push({ id: 'no-ext', severity: 'low', title: 'File has no type ending', detail: "We can't tell what it's meant to be from its name." })
  }

  const expected = EXPECTED[ext]
  if (magic !== 'unknown' && expected && !expected.includes(magic)) {
    const execInside = EXEC_MAGIC.includes(magic)
    f.push({
      id: 'magic-mismatch',
      severity: execInside ? 'critical' : 'high',
      title: execInside ? `Named .${ext} but it's actually a program` : `Named .${ext} but the contents are ${magic.toUpperCase()}`,
      detail: execInside ? 'The file\'s contents start like a program. This is a common malware disguise.' : "The file's real contents don't match its name, which is a common disguise.",
    })
  } else if (magic !== 'unknown' && EXEC_MAGIC.includes(magic) && !EXECUTABLE.has(ext) && !INSTALLERS.has(ext)) {
    f.push({ id: 'magic-mismatch', severity: 'critical', title: "The contents are a program, whatever the name says", detail: 'Its first bytes match a program format. Don\'t open it.' })
  }

  if (magic === 'zip') {
    const entries = listZipEntries(bytes)
    const risky = entries.filter((e) => {
      const x = splitName(e.split('/').pop() ?? '').ext
      return EXECUTABLE.has(x) || INSTALLERS.has(x) || MACRO_DOCS.has(x)
    })
    if (entries.some((e) => /vbaProject\.bin$/i.test(e))) {
      f.push({ id: 'zip-macro', severity: 'high', title: 'Document contains macros', detail: 'We found macro code (vbaProject.bin) inside this Office file.' })
    }
    if (risky.length && !['apk', 'jar', 'ipa', 'xapk', 'apks'].includes(ext)) {
      f.push({ id: 'zip-exec', severity: 'high', title: 'Archive hides programs inside', detail: `Contains ${risky.slice(0, 3).join(', ')}${risky.length > 3 ? '…' : ''}.` })
    }
    if (entries.length && (ext === 'zip' || ARCHIVES.has(ext))) {
      f.push({ id: 'zip-list', severity: 'info', title: `${entries.length} file${entries.length > 1 ? 's' : ''} inside`, detail: entries.slice(0, 6).join(', ') + (entries.length > 6 ? '…' : '') })
    }
  }
  if (magic === 'pdf') {
    const hits = textContains(bytes, ['/JavaScript', '/JS', '/OpenAction', '/Launch', '/EmbeddedFile', '/AA'])
    const scary = hits.filter((h) => h !== '/AA')
    if (hits.includes('/Launch') || (hits.includes('/JavaScript') && hits.includes('/OpenAction'))) {
      f.push({ id: 'pdf-active', severity: 'high', title: 'PDF tries to run code when opened', detail: `Contains ${scary.join(', ')}. Normal documents don't need this.` })
    } else if (scary.length) {
      f.push({ id: 'pdf-active', severity: 'medium', title: 'PDF has active content', detail: `Contains ${scary.join(', ')}. Usually harmless, sometimes abused.` })
    }
  }
  if (magic === 'ole' && textContains(bytes, ['VBA', '_VBA_PROJECT', 'Macros']).length >= 1 && DOC_LIKE.has(ext)) {
    f.push({ id: 'ole-macro', severity: 'high', title: 'Document contains macros', detail: 'Macro code was found inside this document.' })
  }
  if (size === 0) {
    f.push({ id: 'empty', severity: 'info', title: 'Empty file', detail: 'The file has no contents.' })
  }

  return buildResult('file', f, {
    safeSummary: "Looks safe: we didn't find warning signs in this file.",
    details: {
      'File name': name,
      Size: formatBytes(size),
      'Detected type': magic === 'unknown' ? 'Not recognised' : magic.toUpperCase(),
      ...(input.sha256 ? { 'SHA-256': input.sha256 } : {}),
      Privacy: 'Checked on this device. The file was never uploaded.',
    },
  })
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

export async function sha256Hex(data: ArrayBuffer | Uint8Array): Promise<string> {
  const buf = data instanceof Uint8Array ? data : new Uint8Array(data)
  const digest = await crypto.subtle.digest('SHA-256', buf as BufferSource)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}
