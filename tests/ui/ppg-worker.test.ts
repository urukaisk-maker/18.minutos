import { describe, expect, it, vi } from 'vitest'
import { analyzePayload, runAnalysis } from '../../src/pulso/analysis'
import { FS, synthSample } from '../../src/pulso/ppg'
import { createPPGClient } from '../../src/pulso/ppgClient'

function payload(seconds: number, mood: 'calma' | 'activo') {
  const n = Math.floor(seconds * FS)
  const times = new Float32Array(n)
  const values = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    times[i] = (i + 0.5) / FS
    values[i] = synthSample(times[i], mood)
  }
  return { times, values }
}

function asRaw(times: Float32Array, values: Float32Array) {
  return Array.from(times, (t, i) => ({ t, v: values[i] }))
}

describe('worker y hilo principal', () => {
  it('dan exactamente la misma salida (calma, 25 s)', () => {
    const { times, values } = payload(25, 'calma')
    expect(analyzePayload(times, values)).toEqual(runAnalysis(asRaw(times, values)))
  })

  it('dan exactamente la misma salida (activo, 62 s con respiración estable)', () => {
    const { times, values } = payload(62, 'activo')
    const viaWorker = analyzePayload(times, values)
    expect(viaWorker).toEqual(runAnalysis(asRaw(times, values)))
    expect(viaWorker.analysis?.ready).toBe(true)
    expect(viaWorker.respiration?.stable).toBe(true)
  })

  it('con señal insuficiente no inventa análisis', () => {
    const times = new Float32Array([0, 0.03, 0.06])
    const values = new Float32Array([0.4, 0.41, 0.39])
    expect(analyzePayload(times, values)).toEqual({ analysis: null, respiration: null })
  })

  it('el worker ignora análisis con la demo parada y los acepta al arrancar', async () => {
    const posted: Array<{ type: string; id?: number }> = []
    const scope = {
      onmessage: null as ((event: { data: unknown }) => void) | null,
      postMessage: (message: { type: string; id?: number }) => posted.push(message),
    }
    vi.stubGlobal('self', scope)
    await import('../../src/pulso/ppg.worker')

    const { times, values } = payload(25, 'calma')
    scope.onmessage?.({ data: { type: 'analyze', id: 1, times, values } })
    expect(posted).toHaveLength(0)

    scope.onmessage?.({ data: { type: 'start' } })
    scope.onmessage?.({ data: { type: 'analyze', id: 2, times, values } })
    expect(posted).toHaveLength(1)
    expect(posted[0]).toMatchObject({ type: 'result', id: 2 })

    scope.onmessage?.({ data: { type: 'stop' } })
    scope.onmessage?.({ data: { type: 'analyze', id: 3, times, values } })
    expect(posted).toHaveLength(1)

    vi.unstubAllGlobals()
  })
})

describe('cliente con fallback', () => {
  it('sin Worker analiza en el hilo principal y lo dice', () => {
    vi.stubGlobal('Worker', undefined)
    const client = createPPGClient()
    expect(client.mode).toBe('main')

    const seen: Array<{ bpm?: number }> = []
    client.onResult((result) => seen.push({ bpm: result.analysis?.bpm }))
    const { times, values } = payload(25, 'calma')
    client.analyze(asRaw(times, values))

    expect(seen).toHaveLength(1)
    expect(seen[0].bpm).toBeGreaterThan(50)
    client.dispose()
    vi.unstubAllGlobals()
  })

  it('no emite nada tras stop() ni tras dispose()', () => {
    vi.stubGlobal('Worker', undefined)
    const client = createPPGClient()
    const seen: unknown[] = []
    client.onResult((result) => seen.push(result))
    const { times, values } = payload(25, 'calma')
    const raw = asRaw(times, values)

    client.stop()
    client.analyze(raw)
    expect(seen).toHaveLength(0)

    client.dispose()
    client.analyze(raw)
    expect(seen).toHaveLength(0)
    vi.unstubAllGlobals()
  })
})
