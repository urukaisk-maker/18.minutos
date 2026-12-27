/**
 * Cliente de análisis con worker y caída al hilo principal.
 *
 * - Si hay `Worker`, el análisis se hace fuera del hilo de pintado y los
 *   arrays viajan como transferibles (zero-copy).
 * - Si no lo hay (Safari antiguo, pruebas, worker que falla al arrancar), se
 *   ejecuta la misma función `runAnalysis` en el hilo principal. Misma firma,
 *   mismo resultado.
 * - Solo hay una petición en vuelo: si el worker va lento, se descartan
 *   ventanas en vez de acumular cola.
 */

import { analyzePayload, runAnalysis, type PPGResult } from './analysis'
import type { RawSample } from './ppg'

export type PPGClientMode = 'worker' | 'main'

export type PPGClient = {
  readonly mode: PPGClientMode
  analyze(raw: RawSample[]): void
  onResult(listener: (result: PPGResult) => void): () => void
  stop(): void
  dispose(): void
}

type Incoming = { type: 'result'; id: number; result: PPGResult }

export function createPPGClient(): PPGClient {
  const listeners = new Set<(result: PPGResult) => void>()
  let disposed = false
  let stopped = false
  let inFlight = false
  let id = 0
  let mode: PPGClientMode = 'main'

  const emit = (result: PPGResult) => {
    if (disposed) return
    listeners.forEach((listener) => listener(result))
  }

  let worker: Worker | null = null
  if (typeof Worker !== 'undefined') {
    try {
      worker = new Worker(new URL('./ppg.worker.ts', import.meta.url), { type: 'module' })
      mode = 'worker'
      worker.onmessage = (event: MessageEvent<Incoming>) => {
        const data = event.data
        if (!data || data.type !== 'result' || data.id !== id) return
        inFlight = false
        emit(data.result)
      }
      worker.onerror = () => {
        worker?.terminate()
        worker = null
        mode = 'main'
        inFlight = false
      }
      worker.postMessage({ type: 'start' } satisfies { type: 'start' })
    } catch {
      worker = null
      mode = 'main'
    }
  }

  return {
    get mode() {
      return mode
    },
    analyze(raw) {
      if (disposed || stopped || raw.length < 8) return

      if (!worker) {
        emit(runAnalysis(raw))
        return
      }
      if (inFlight) return

      const n = raw.length
      const times = new Float32Array(n)
      const values = new Float32Array(n)
      for (let i = 0; i < n; i++) {
        times[i] = raw[i].t
        values[i] = raw[i].v
      }
      id += 1
      inFlight = true
      worker.postMessage({ type: 'analyze', id, times, values }, [times.buffer, values.buffer])
    },
    onResult(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    stop() {
      stopped = true
      worker?.postMessage({ type: 'stop' } satisfies { type: 'stop' })
    },
    dispose() {
      disposed = true
      worker?.terminate()
      worker = null
      listeners.clear()
    },
  }
}

export { analyzePayload }
