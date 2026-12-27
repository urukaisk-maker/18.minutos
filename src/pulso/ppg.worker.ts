/**
 * Worker del análisis PPG. Recibe tiempos y valores como Float32Array
 * transferibles (zero-copy) y devuelve el mismo `PPGResult` que la versión
 * síncrona. Se para con `stop` para no gastar CPU cuando la demo está apagada.
 */

import { analyzePayload, type PPGResult } from './analysis'

type Start = { type: 'start' }
type Stop = { type: 'stop' }
type Analyze = { type: 'analyze'; id: number; times: Float32Array; values: Float32Array }
type Inbound = Start | Stop | Analyze

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<Inbound>) => void) | null
  postMessage: (message: unknown) => void
}

let running = false

scope.onmessage = (event: MessageEvent<Inbound>) => {
  const data = event.data
  if (!data) return

  if (data.type === 'start') {
    running = true
    return
  }
  if (data.type === 'stop') {
    running = false
    return
  }
  if (data.type !== 'analyze' || !running) return

  const result: PPGResult = analyzePayload(data.times, data.values)
  scope.postMessage({ type: 'result', id: data.id, result })
}
