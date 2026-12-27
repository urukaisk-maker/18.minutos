import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { activationFrom, activationLabel } from '../../src/pulso/ppg'

/**
 * Guardia de copy: las frases que el capítulo decidió no usar no deben volver.
 * Se leen las fuentes porque el problema es exactamente el texto publicado.
 */
const read = (rel: string) => readFileSync(join(process.cwd(), rel), 'utf8')

const SOURCES = [
  'index.html',
  'src/App.tsx',
  'src/pulso/PulsoLab.tsx',
  'src/voz/VozLab.tsx',
  'src/jardin/JardinLab.tsx',
  'src/share/card.ts',
]

describe('copy del capítulo', () => {
  it('Pulso no promete un «nivel de estrés»', () => {
    for (const file of SOURCES) {
      const text = read(file)
      expect(text, `${file} sigue diciendo estrés`).not.toMatch(/nivel de estrés|Nivel de estrés/i)
      expect(text, `${file} sigue midiendo «estrés» en la UI`).not.toMatch(/estrés<\/span>|estrés \$/)
    }
  })

  it('el índice se llama activación y lo dice por escrito', () => {
    const lab = read('src/pulso/PulsoLab.tsx')
    expect(lab).toContain('Índice de activación')
    expect(lab).toContain('no mide estrés clínico')
    expect(lab).toContain('FFT 20 s')
    expect(lab, 'jerga sin glosario en la UI').not.toContain('tono autonómico')
    expect(lab).toContain('ventanas: 20 s (FFT) · 60 s (respiración) · 72 s (HRV)')
  })

  it('el Jardín no dice «IA»: es un asesor por reglas', () => {
    const app = read('src/App.tsx')
    const jardin = read('src/jardin/JardinLab.tsx')
    expect(app).not.toMatch(/controlada por IA|«IA»/)
    expect(read('index.html')).not.toMatch(/IA local/)
    expect(jardin).not.toMatch(/IA local|IA auto|>IA </)
    expect(jardin).toContain('asesor local · reglas + series')
  })

  it('Voz distingue tu grabación de la voz aproximada del navegador', () => {
    const voz = read('src/voz/VozLab.tsx')
    expect(voz).toContain('Escuchar mi grabación')
    expect(voz).toContain('Voz aproximada (navegador)')
    expect(voz).not.toContain('Escuchar mi voz')
  })

  it('el SQI no se rellena a tres dígitos', () => {
    const lab = read('src/pulso/PulsoLab.tsx')
    expect(lab).not.toContain('padStart(3')
    expect(lab).toContain("'SQI —'")
  })
})

describe('índice de activación', () => {
  it('se queda entre 0 y 100 en los extremos', () => {
    expect(activationFrom(35, 200)).toBe(0)
    expect(activationFrom(200, 5)).toBe(100)
    expect(activationFrom(70, 45)).toBeGreaterThanOrEqual(0)
    expect(activationFrom(70, 45)).toBeLessThanOrEqual(100)
  })

  it('sube con el pulso y baja con la variabilidad', () => {
    expect(activationFrom(80, 45)).toBeGreaterThan(activationFrom(60, 45))
    expect(activationFrom(70, 20)).toBeGreaterThan(activationFrom(70, 90))
  })

  it('las tres bandas cubren todo el rango sin huecos', () => {
    expect(activationLabel(10).label).toBe('Calma')
    expect(activationLabel(45).label).toBe('Activación')
    expect(activationLabel(80).label).toBe('Carga alta')
    for (const score of [0, 31, 32, 63, 64, 100]) {
      expect(activationLabel(score).hint.length).toBeGreaterThan(20)
    }
  })
})
