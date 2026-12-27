/**
 * Una sola implementación del análisis, compartida por el hilo principal y el
 * worker. Así el fallback no puede divergir: es el mismo código.
 */

import {
  analyzePPG,
  estimateRespiration,
  type Analysis,
  type RawSample,
  type RespirationEstimate,
} from './ppg'

export type AnalysisSnapshot = Omit<Analysis, 'wave'>

export type PPGResult = {
  analysis: AnalysisSnapshot | null
  respiration: RespirationEstimate | null
}

export function runAnalysis(raw: RawSample[]): PPGResult {
  const respiration = estimateRespiration(raw)
  const analysis = analyzePPG(raw)
  if (!analysis) return { analysis: null, respiration }
  const { wave, ...snapshot } = analysis
  void wave
  return { analysis: snapshot, respiration }
}

/** Reconstruye las muestras desde los arrays transferidos y analiza. */
export function analyzePayload(times: Float32Array, values: Float32Array): PPGResult {
  const n = Math.min(times.length, values.length)
  const raw: RawSample[] = new Array(n)
  for (let i = 0; i < n; i++) raw[i] = { t: times[i], v: values[i] }
  return runAnalysis(raw)
}
