import { describe, expect, it } from 'vitest'
import { buildSummaryText, formatClock, summaryFileName } from '../../src/session/summary'

const state = {
  startedAt: new Date('2026-12-27T10:00:00Z').getTime(),
  lastActivityAt: new Date('2026-12-27T10:18:00Z').getTime(),
  activeMs: 600 * 1000,
  counts: { pulso: 2, voz: 1, jardin: 3 } as const,
  summaryShown: false,
}

describe('resumen exportable', () => {
  it('cuenta lo medido, el tiempo activo y los hitos alcanzados', () => {
    const text = buildSummaryText(
      { ...state, counts: { ...state.counts } },
      600,
      [
        { at: 240, text: 'Cuatro minutos' },
        { at: 720, text: 'Doce minutos' },
      ],
      new Date('2026-12-27T10:18:00Z'),
    )
    expect(text).toContain('Mediciones de pulso: 2')
    expect(text).toContain('Perfiles de voz: 1')
    expect(text).toContain('Días de jardín: 3')
    expect(text).toContain('Tiempo activo: 10:00 de 18:00')
    expect(text).toContain('04′ alcanzado')
    expect(text).toContain('12′ pendiente')
    expect(text).toContain('no han salido del dispositivo')
    expect(text).toContain('https://18minutos.urukais.com')
  })

  it('formatea el reloj sin negativos', () => {
    expect(formatClock(0)).toBe('00:00')
    expect(formatClock(65)).toBe('01:05')
    expect(formatClock(-5)).toBe('00:00')
    expect(formatClock(1080)).toBe('18:00')
  })

  it('nombra el archivo con fecha y hora', () => {
    expect(summaryFileName(new Date('2026-12-27T09:05:00'))).toBe('18minutos-sesion-20261227-0905.txt')
  })
})
