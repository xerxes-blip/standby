import type { ScanResult } from '../engine'
import type { PolicyOutcome } from '../tapeout'
import { getVoiceOn } from './storage'

export const voiceSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window

/** Speak the verdict in one sentence. Silent if the user turned voice off. */
export function policySentence(p?: PolicyOutcome | null): string {
  if (!p) return ''
  const word = p.verdict === 'block' ? 'block' : p.verdict === 'warn' ? 'warn' : 'safe'
  return p.source === 'onchain'
    ? ` Verified on TapeOut, X Layer: the on-chain policy says ${word}.`
    : ` TapeOut policy, simulated on your device: ${word}.`
}

export function speakResult(r: ScanResult, policy?: PolicyOutcome | null) {
  if (!getVoiceOn() || !voiceSupported()) return
  const text = (r.summary + policySentence(policy)).replace(/[“”"]/g, '').replace(/\(.*?\)/g, '')
  try {
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.rate = 1
    u.pitch = r.verdict === 'danger' || policy?.verdict === 'block' ? 0.95 : 1
    const voices = window.speechSynthesis.getVoices()
    const en = voices.find((v) => /en[-_](US|GB)/i.test(v.lang) && /female|samantha|google us|aria|jenny/i.test(v.name)) ?? voices.find((v) => v.lang.startsWith('en'))
    if (en) u.voice = en
    window.speechSynthesis.speak(u)
  } catch {
    /* ignore */
  }
}

export function stopSpeaking() {
  if (voiceSupported()) window.speechSynthesis.cancel()
}
