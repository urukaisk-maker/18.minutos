import { beforeEach, describe, expect, it } from 'vitest'
import { cardAlt, cardFileName, renderCard, type PulsoCardData, type VozCardData } from '../../src/share/card'

const drawn: string[] = []
const gradient = { addColorStop() {} }
const ctx = {
  createLinearGradient: () => gradient,
  createRadialGradient: () => gradient,
  fillRect() {},
  fillText: (text: string) => drawn.push(text),
  measureText: (text: string) => ({ width: text.length * 9 }),
  beginPath() {},
  moveTo() {},
  lineTo() {},
  stroke() {},
  set fillStyle(_value: string) {},
  set strokeStyle(_value: string) {},
  set lineWidth(_value: number) {},
  set lineJoin(_value: string) {},
  set shadowColor(_value: string) {},
  set shadowBlur(_value: number) {},
  set font(_value: string) {},
  set textAlign(_value: string) {},
}

const pulso: PulsoCardData = {
  bpm: 68,
  sqi: 0.86,
  rmssd: 42,
  respiration: 14,
  perfusion: 2.4,
  activation: 31,
  wave: Array.from({ length: 120 }, (_, i) => Math.sin(i / 6)),
}

const voz: VozCardData = {
  f0Median: 118,
  f0Low: 96,
  f0High: 144,
  centroid: 1820,
  wordsPerMinute: 132,
  histogram: Array.from({ length: 24 }, (_, i) => Math.max(0.05, 1 - Math.abs(i - 10) / 12)),
}

beforeEach(() => {
  drawn.length = 0
  HTMLCanvasElement.prototype.getContext = (() => ctx) as unknown as typeof HTMLCanvasElement.prototype.getContext
  Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
    configurable: true,
    value(callback: BlobCallback) {
      callback(new Blob(['png'], { type: 'image/png' }))
    },
  })
})

describe('tarjetas PNG', () => {
  it('dibuja la tarjeta de pulso con sus métricas y la onda', async () => {
    const blob = await renderCard({ kind: 'pulso', data: pulso })
    expect(blob).not.toBeNull()
    expect(blob?.size).toBeGreaterThan(0)
    expect(blob?.type).toBe('image/png')
    expect(drawn.join(' | ')).toContain('68')
    expect(drawn).toContain('ppm')
    expect(drawn.join(' | ')).toContain('CALIDAD SQI')
    expect(drawn.join(' | ')).toContain('RESPIRACIÓN')
    expect(drawn.join(' | ')).toContain('18minutos.urukais.com')
  })

  it('dibuja la tarjeta de voz con el histograma y la de jardín con barras', async () => {
    await renderCard({ kind: 'voz', data: voz })
    expect(drawn.join(' | ')).toContain('70 Hz')
    expect(drawn.join(' | ')).toContain('350 Hz')
    expect(drawn.join(' | ')).toContain('CADENCIA')

    drawn.length = 0
    await renderCard({
      kind: 'jardin',
      data: { day: 12, health: 81, growth: 44, stage: 'vegetativo', ph: 6.02, ec: 1.6 },
    })
    expect(drawn.join(' | ')).toContain('12')
    expect(drawn.join(' | ')).toContain('SALUD')
    expect(drawn.join(' | ')).toContain('81%')
  })

  it('describe la imagen para lectores de pantalla', () => {
    expect(cardAlt({ kind: 'pulso', data: pulso })).toBe(
      'Tarjeta de tu pulso: 68 ppm, calidad 86%, 42 ms de HRV, respiración 14 rpm.',
    )
    expect(cardAlt({ kind: 'voz', data: voz })).toContain('118 Hz de mediana')
    expect(cardAlt({ kind: 'jardin', data: { day: 12, health: 81, growth: 44, stage: 'vegetativo', ph: 6, ec: 1.6 } })).toContain(
      'día 12',
    )
  })

  it('nombre de archivo con patrón estable', () => {
    expect(cardFileName('pulso', new Date('2026-12-27T09:05:00'))).toBe('18minutos-pulso-20261227-0905.png')
  })
})

describe('tipografías con prisa', () => {
  it('no espera más que el timeout si una fuente no carga', async () => {
    const originalFonts = Object.getOwnPropertyDescriptor(document, 'fonts')
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: {
        load: () => new Promise(() => {}),
      },
    })
    try {
      const { loadCardFonts } = await import('../../src/share/card')
      const started = Date.now()
      await loadCardFonts(20)
      expect(Date.now() - started).toBeLessThan(500)
    } finally {
      if (originalFonts) Object.defineProperty(document, 'fonts', originalFonts)
      else delete (document as unknown as { fonts?: unknown }).fonts
    }
  })
})
