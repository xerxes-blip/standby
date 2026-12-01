import type { ScanResult } from '../engine'
import { getVoiceOn } from './storage'

export const voiceSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window

/** Speak the verdict in one sentence. Silent if the user turned voice off. */
export function speakResult(r: ScanResult) {
  if (!getVoiceOn() || !voiceSupported()) return
  const text = r.summary.replace(/[“”"]/g, '').replace(/\(.*?\)/g, '')
  try {
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.rate = 1
    u.pitch = r.verdict === 'danger' ? 0.95 : 1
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
