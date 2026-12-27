import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import GardenVoice from '../../src/jardin/GardenVoice'
import { diaryScript, pickSpanishVoice, speechParams } from '../../src/voz/speech'

const SPANISH = { lang: 'es-ES', name: 'Mónica', default: false } as SpeechSynthesisVoice
const ENGLISH = { lang: 'en-US', name: 'Samantha', default: true } as SpeechSynthesisVoice

const spoken: Array<{ text: string; rate: number; pitch: number }> = []
const order: string[] = []

class FakeUtterance {
  text: string
  rate = 1
  pitch = 1
  volume = 1
  lang = ''
  voice: SpeechSynthesisVoice | null = null
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(text: string) {
    this.text = text
  }
}

const synth = {
  speak: (utterance: FakeUtterance) => {
    order.push('speak')
    spoken.push({ text: utterance.text, rate: utterance.rate, pitch: utterance.pitch })
  },
  cancel: () => {
    order.push('cancel')
  },
  getVoices: () => [ENGLISH, SPANISH],
  addEventListener: () => {},
  removeEventListener: () => {},
}

const profile = {
  f0Median: 210,
  f0Low: 140,
  f0High: 260,
  centroid: 1800,
  wordsPerMinute: 140,
}

beforeEach(() => {
  localStorage.clear()
  spoken.length = 0
  order.length = 0
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth })
})

afterEach(() => {
  vi.unstubAllGlobals()
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: undefined })
})

describe('parámetros de la voz aproximada', () => {
  it('convierte cadencia y tono en rate/pitch dentro de rango', () => {
    expect(speechParams(profile)).toEqual({ rate: 1, pitch: 1.25, volume: 1 })
    expect(speechParams({ ...profile, wordsPerMinute: 900 }).rate).toBe(2)
    expect(speechParams({ ...profile, wordsPerMinute: 10 }).rate).toBe(0.5)
    expect(speechParams({ ...profile, f0Median: 20 }).pitch).toBe(0.5)
    expect(speechParams({ ...profile, f0Median: 500 }).pitch).toBe(2)
  })

  it('recorta el diario a cuatro entradas y resume el resto', () => {
    const entries = Array.from({ length: 6 }, (_, i) => ({ day: 6 - i, note: `nota ${i}` }))
    const script = diaryScript(entries)
    expect(script).toContain('Día 6: nota 0')
    expect(script).toContain('Día 3: nota 3')
    expect(script).not.toContain('Día 2')
    expect(script).toContain('Y 2 entradas más')
    expect(diaryScript([])).toBe('')
  })

  it('prefiere la voz en español', () => {
    expect(pickSpanishVoice([ENGLISH, SPANISH])?.lang).toBe('es-ES')
    expect(pickSpanishVoice([ENGLISH])?.lang).toBe('en-US')
    expect(pickSpanishVoice([])).toBeNull()
  })
})

describe('botón «leer con mi voz»', () => {
  const entries = [
    { day: 5, note: 'pH estable en 6,0' },
    { day: 4, note: 'subí EC a 1,6' },
  ]

  it('cancela antes de hablar y aplica rate/pitch del perfil', () => {
    localStorage.setItem('18m.voz.v1', JSON.stringify([profile]))
    render(<GardenVoice entries={entries} />)

    fireEvent.click(screen.getByRole('button', { name: /leer el diario/i }))
    expect(order).toEqual(['cancel', 'speak'])
    expect(spoken[0].text).toContain('Día 5: pH estable en 6,0.')
    expect(spoken[0].rate).toBe(1)
    expect(spoken[0].pitch).toBe(1.25)
    expect(screen.getByRole('button', { name: /parar la lectura/i })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /parar la lectura/i }))
    expect(order.filter((step) => step === 'cancel')).toHaveLength(2)
    expect(screen.getByRole('button', { name: /leer el diario/i })).toBeTruthy()
  })

  it('sin perfil de voz está deshabilitado y explica por qué', () => {
    render(<GardenVoice entries={entries} />)
    const button = screen.getByRole('button', { name: /leer el diario/i }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('title')).toContain('Graba tu voz primero')
  })

  it('sin entradas en el diario también está deshabilitado', () => {
    localStorage.setItem('18m.voz.v1', JSON.stringify([profile]))
    render(<GardenVoice entries={[]} />)
    const button = screen.getByRole('button', { name: /leer el diario/i }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('title')).toContain('Añade una entrada')
  })

  it('sin speechSynthesis no se muestra el botón', () => {
    localStorage.setItem('18m.voz.v1', JSON.stringify([profile]))
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: undefined })
    render(<GardenVoice entries={entries} />)
    expect(screen.queryByRole('button', { name: /leer el diario/i })).toBeNull()
  })
})
