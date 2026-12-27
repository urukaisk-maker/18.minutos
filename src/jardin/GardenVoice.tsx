import { useEffect, useState } from 'react'
import {
  diaryScript,
  pickSpanishVoice,
  readVoiceProfile,
  speakWithProfile,
  speechParams,
  speechSupported,
} from '../voz/speech'

type Props = {
  entries: Array<{ day: number; note: string }>
}

/**
 * Botón «Leer con mi voz aproximada» del diario. Habla dentro del gesto del
 * usuario (Safari lo exige), cancela cualquier lectura anterior y se calla al
 * desmontar. Si el perfil se crea después, el botón se habilita al siguiente
 * render porque el perfil se lee de localStorage en cada pasada.
 */
export default function GardenVoice({ entries }: Props) {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => {
    try {
      return synth?.getVoices?.() ?? []
    } catch {
      return []
    }
  })
  const [speaking, setSpeaking] = useState(false)
  const profile = readVoiceProfile()

  useEffect(() => {
    if (!synth) return
    const load = () => {
      try {
        setVoices(synth.getVoices())
      } catch {
        setVoices([])
      }
    }
    load()
    synth.addEventListener?.('voiceschanged', load)
    return () => {
      synth.removeEventListener?.('voiceschanged', load)
      synth.cancel()
    }
  }, [synth])

  if (!speechSupported(synth, voices)) return null

  const reason = !profile
    ? 'Graba tu voz primero en 3.2 Voz'
    : entries.length === 0
      ? 'Añade una entrada al diario primero'
      : 'Voz aproximada del navegador: ajusta tono y velocidad a tu perfil, no es tu voz clonada'

  const toggle = () => {
    if (!synth) return
    if (speaking) {
      synth.cancel()
      setSpeaking(false)
      return
    }
    const params = speechParams(profile!)
    const utterance = speakWithProfile(synth, diaryScript(entries), params, pickSpanishVoice(voices))
    if (!utterance) return
    setSpeaking(true)
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
  }

  return (
    <button
      className={`btn ghost tiny-btn ${speaking ? 'is-on' : ''}`}
      onClick={toggle}
      disabled={!profile || entries.length === 0}
      title={reason}
      aria-label={speaking ? 'Parar la lectura del diario' : 'Leer el diario con mi voz aproximada'}
    >
      {speaking ? 'Parar lectura' : 'Leer con mi voz'}
    </button>
  )
}
