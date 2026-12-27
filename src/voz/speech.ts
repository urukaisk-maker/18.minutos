/** «Voz lee el Jardín»: hablar con la voz aproximada del navegador. */

import { STORAGE_KEYS } from '../site'

export type VoiceProfile = {
  f0Median: number
  f0Low: number
  f0High: number
  centroid: number
  wordsPerMinute: number
}

export type SpeechParams = { rate: number; pitch: number; volume: number }

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/**
 * Traduce el perfil de voz a parámetros de síntesis.
 * `rate` fuera de 0,5–2 se ignora en la mayoría de navegadores, así que se
 * recorta; `pitch` mapea los 70–350 Hz del perfil a 0,5–2.
 */
export function speechParams(profile: VoiceProfile): SpeechParams {
  return {
    rate: clamp(profile.wordsPerMinute / 140, 0.5, 2),
    pitch: clamp(0.5 + ((profile.f0Median - 70) / 280) * 1.5, 0.5, 2),
    volume: 1,
  }
}

/** Las últimas `max` entradas del diario y un resumen del resto. */
export function diaryScript(entries: Array<{ day: number; note: string }>, max = 4): string {
  if (entries.length === 0) return ''
  const picked = entries.slice(0, max)
  const lines = picked.map((entry) => `Día ${entry.day}: ${entry.note.replace(/\.$/, '')}.`)
  const rest = entries.length - picked.length
  if (rest > 0) lines.push(`Y ${rest} ${rest === 1 ? 'entrada más' : 'entradas más'}.`)
  return lines.join(' ')
}

export function pickSpanishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  return voices.find((voice) => voice.lang?.toLowerCase().startsWith('es')) ?? voices[0] ?? null
}

export function speechSupported(
  synth: SpeechSynthesis | undefined,
  voices: SpeechSynthesisVoice[],
): boolean {
  return Boolean(synth && typeof synth.speak === 'function' && voices.length > 0)
}

/** Lee el último perfil guardado en 3.2 Voz, si existe. */
export function readVoiceProfile(): VoiceProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.voz)
    if (!raw) return null
    const list = JSON.parse(raw) as VoiceProfile[]
    if (!Array.isArray(list) || list.length === 0) return null
    const profile = list[0]
    if (!profile || typeof profile.f0Median !== 'number' || typeof profile.wordsPerMinute !== 'number') {
      return null
    }
    return profile
  } catch {
    return null
  }
}

export function speakWithProfile(
  synth: SpeechSynthesis,
  text: string,
  params: SpeechParams,
  voice?: SpeechSynthesisVoice | null,
): SpeechSynthesisUtterance | null {
  if (!text || typeof SpeechSynthesisUtterance === 'undefined') return null

  // Cancelar antes de hablar: si ya había una lectura, no se encola.
  synth.cancel()

  const utterance = new SpeechSynthesisUtterance(text)
  if (voice) utterance.voice = voice
  utterance.lang = voice?.lang ?? 'es-ES'
  utterance.rate = params.rate
  utterance.pitch = params.pitch
  utterance.volume = params.volume
  synth.speak(utterance)
  return utterance
}
