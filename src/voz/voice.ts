/** Análisis de voz en el navegador: tono fundamental, brillo y cadencia. */

export type VoiceStats = {
  duration: number
  f0Median: number
  f0Low: number
  f0High: number
  centroid: number
  voicedRatio: number
  histogram: number[]
  wordsPerMinute: number
  samples: number
}

const HZ_LO = 70
const HZ_HI = 350

/**
 * Detección de f0 por YIN (diferencia acumulada normalizada).
 * Robusto frente al error de octava del autocorrelador clásico.
 */
export function detectPitch(buf: Float32Array, sampleRate: number): number | null {
  let rms = 0
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i]
  rms = Math.sqrt(rms / buf.length)
  if (rms < 0.008) return null

  // Diezmamos a ~24 kHz: suficiente para voces y mucho más barato en móvil.
  let data: Float32Array = buf
  let sr = sampleRate
  if (sampleRate >= 32000) {
    const half = buf.length >> 1
    const dec = new Float32Array(half)
    for (let i = 0; i < half; i++) dec[i] = (buf[2 * i] + buf[2 * i + 1]) * 0.5
    data = dec
    sr = sampleRate / 2
  }

  const maxLag = Math.min(Math.floor(sr / 65), Math.floor(data.length / 2) - 1)
  const minLag = Math.max(2, Math.floor(sr / 420))
  const W = data.length - maxLag
  if (maxLag <= minLag || W < 200) return null

  const diff = new Float32Array(maxLag + 1)
  for (let tau = 1; tau <= maxLag; tau++) {
    let sum = 0
    for (let i = 0; i < W; i++) {
      const d = data[i] - data[i + tau]
      sum += d * d
    }
    diff[tau] = sum
  }

  const cmnd = new Float32Array(maxLag + 1)
  let running = 0
  cmnd[0] = 1
  for (let tau = 1; tau <= maxLag; tau++) {
    running += diff[tau]
    cmnd[tau] = running > 0 ? (diff[tau] * tau) / running : 1
  }

  let tau = -1
  for (let t = minLag; t <= maxLag; t++) {
    if (cmnd[t] < 0.16) {
      while (t + 1 <= maxLag && cmnd[t + 1] < cmnd[t]) t++
      tau = t
      break
    }
  }
  if (tau < 0) return null

  let refined = tau
  if (tau > minLag && tau < maxLag) {
    const a = cmnd[tau - 1]
    const b = cmnd[tau]
    const c = cmnd[tau + 1]
    const denom = a - 2 * b + c
    if (Math.abs(denom) > 1e-12) {
      const delta = (0.5 * (a - c)) / denom
      if (Math.abs(delta) < 1) refined = tau + delta
    }
  }

  const f0 = sr / refined
  if (!Number.isFinite(f0) || f0 < 60 || f0 > 420) return null
  return f0
}

export function spectralCentroid(freqDb: Float32Array, sampleRate: number, fftSize: number): number {
  let num = 0
  let den = 0
  for (let i = 1; i < freqDb.length; i++) {
    const mag = Math.pow(10, freqDb[i] / 20)
    const hz = (i * sampleRate) / fftSize
    num += hz * mag
    den += mag
  }
  return den > 0 ? num / den : 0
}

const percentile = (sorted: number[], p: number) => {
  if (!sorted.length) return 0
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.round((sorted.length - 1) * p)))
  return sorted[idx]
}

export function buildStats(f0: number[], centroids: number[], attempts: number, duration: number, words: number): VoiceStats | null {
  if (!f0.length || duration <= 0) return null
  const sorted = [...f0].sort((a, b) => a - b)
  const median = percentile(sorted, 0.5)
  const bins = new Array(24).fill(0)
  for (const v of f0) {
    const idx = Math.min(23, Math.max(0, Math.floor(((v - HZ_LO) / (HZ_HI - HZ_LO)) * 24)))
    bins[idx]++
  }
  const maxBin = Math.max(...bins, 1)
  return {
    duration,
    f0Median: median,
    f0Low: percentile(sorted, 0.1),
    f0High: percentile(sorted, 0.9),
    centroid: centroids.length ? centroids.reduce((a, b) => a + b, 0) / centroids.length : 0,
    voicedRatio: attempts > 0 ? Math.min(1, f0.length / attempts) : 0,
    histogram: bins.map((b) => b / maxBin),
    wordsPerMinute: duration > 3 ? Math.round((words / duration) * 60) : 0,
    samples: f0.length,
  }
}

/** Perfil exportable: solo estadísticas, nunca audio. */
export function voiceProfile(stats: VoiceStats) {
  return {
    schema: '18m.voice-profile/1',
    created: new Date().toISOString(),
    locale: 'es-ES',
    f0_median_hz: Math.round(stats.f0Median),
    f0_p10_p90_hz: [Math.round(stats.f0Low), Math.round(stats.f0High)],
    brightness_hz: Math.round(stats.centroid),
    voiced_ratio: Number(stats.voicedRatio.toFixed(2)),
    words_per_minute: stats.wordsPerMinute,
    sample_seconds: Number(stats.duration.toFixed(1)),
    note: 'Perfil estadístico local. No contiene audio ni identificadores.',
  }
}
