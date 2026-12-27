/**
 * Procesado de señal PPG muy ligero, pensado para correr en el navegador.
 * Entrada: muestras { t (segundos), v (intensidad normalizada) } tomadas de la cámara.
 * Salida: pulso, calidad de señal, variabilidad (RMSSD) y forma de onda filtrada.
 */

export const FS = 30
const WINDOW_S = 20

export type RawSample = { t: number; v: number }

export type Analysis = {
  bpm: number
  sqi: number
  coherence: number
  rmssd: number | null
  perfusion: number
  wave: Float64Array
  seconds: number
  ready: boolean
  peaks: number
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

/** Remuestrea a una rejilla uniforme de `fs` Hz, cubriendo como máximo `windowS`. */
export function resampleWindow(raw: RawSample[], windowS = WINDOW_S, fs = FS): Float64Array | null {
  if (raw.length < 8) return null
  const end = raw[raw.length - 1].t
  const span = Math.min(windowS, end - raw[0].t)
  if (span < 4) return null
  const n = Math.floor(span * fs)
  if (n < 60) return null
  const start = end - span
  const out = new Float64Array(n)
  let j = 0
  for (let i = 0; i < n; i++) {
    const t = start + i / fs
    while (j < raw.length - 2 && raw[j + 1].t < t) j++
    const a = raw[j]
    const b = raw[Math.min(j + 1, raw.length - 1)]
    const dt = b.t - a.t
    const w = dt > 1e-6 ? (t - a.t) / dt : 0
    out[i] = a.v + (b.v - a.v) * clamp(w)
  }
  return out
}

export function detrend(x: Float64Array): Float64Array {
  const n = x.length
  let sx = 0, sy = 0, sxx = 0, sxy = 0
  for (let i = 0; i < n; i++) {
    sx += i
    sy += x[i]
    sxx += i * i
    sxy += i * x[i]
  }
  const denom = n * sxx - sx * sx
  const b = Math.abs(denom) > 1e-9 ? (n * sxy - sx * sy) / denom : 0
  const a = (sy - b * sx) / n
  const out = new Float64Array(n)
  for (let i = 0; i < n; i++) out[i] = x[i] - (a + b * i)
  return out
}

export function stddev(x: Float64Array): number {
  let m = 0
  for (let i = 0; i < x.length; i++) m += x[i]
  m /= x.length
  let s = 0
  for (let i = 0; i < x.length; i++) s += (x[i] - m) ** 2
  return Math.sqrt(s / x.length)
}

type Biquad = { type: 'hp' | 'lp'; f0: number; q: number }

function biquadCoefs({ type, f0, q }: Biquad, fs: number) {
  const w0 = (2 * Math.PI * f0) / fs
  const cos = Math.cos(w0)
  const alpha = Math.sin(w0) / (2 * q)
  let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number
  if (type === 'hp') {
    b0 = (1 + cos) / 2
    b1 = -(1 + cos)
    b2 = (1 + cos) / 2
  } else {
    b0 = (1 - cos) / 2
    b1 = 1 - cos
    b2 = (1 - cos) / 2
  }
  a0 = 1 + alpha
  a1 = -2 * cos
  a2 = 1 - alpha
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 }
}

function applyBiquad(x: Float64Array, spec: Biquad, fs: number): Float64Array {
  const { b0, b1, b2, a1, a2 } = biquadCoefs(spec, fs)
  const y = new Float64Array(x.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) {
    const xi = x[i]
    const yi = b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
    x2 = x1
    x1 = xi
    y2 = y1
    y1 = yi
    y[i] = yi
  }
  return y
}

export function bandpass(x: Float64Array, fs: number, lo: number, hi: number): Float64Array {
  const hp = applyBiquad(x, { type: 'hp', f0: lo, q: 0.707 }, fs)
  return applyBiquad(hp, { type: 'lp', f0: hi, q: 0.707 }, fs)
}

/** FFT radix-2 in-place (longitud potencia de 2). */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      const tr = re[i]; re[i] = re[j]; re[j] = tr
      const ti = im[i]; im[i] = im[j]; im[j] = ti
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len
    const wr = Math.cos(ang)
    const wi = Math.sin(ang)
    const half = len >> 1
    for (let i = 0; i < n; i += len) {
      let cr = 1
      let ci = 0
      for (let k = 0; k < half; k++) {
        const ur = re[i + k]
        const ui = im[i + k]
        const vr = re[i + k + half] * cr - im[i + k + half] * ci
        const vi = re[i + k + half] * ci + im[i + k + half] * cr
        re[i + k] = ur + vr
        im[i + k] = ui + vi
        re[i + k + half] = ur - vr
        im[i + k + half] = ui - vi
        const ncr = cr * wr - ci * wi
        ci = cr * wi + ci * wr
        cr = ncr
      }
    }
  }
}

/** Detecta máximos locales con separación mínima fisiológica. */
export function detectPeaks(x: Float64Array, fs: number): number[] {
  const n = x.length
  if (n < fs) return []
  const sorted = Float64Array.from(x).sort()
  const p90 = sorted[Math.floor(n * 0.9)]
  const th = Math.max(0.15, p90 * 0.35)
  const minGap = Math.round(0.32 * fs)
  const peaks: number[] = []
  let last = -minGap
  for (let i = 1; i < n - 1; i++) {
    if (x[i] <= x[i - 1] || x[i] < x[i + 1] || x[i] < th) continue
    if (i - last < minGap) {
      if (peaks.length && x[i] > x[peaks[peaks.length - 1]]) peaks[peaks.length - 1] = i
      continue
    }
    peaks.push(i)
    last = i
  }
  return peaks
}

/**
 * Analiza la ventana de muestras y devuelve una lectura.
 * `null` cuando todavía no hay señal suficiente.
 */
export function analyzePPG(raw: RawSample[], windowS = WINDOW_S): Analysis | null {
  const x0 = resampleWindow(raw, windowS)
  if (!x0) return null
  const x = detrend(x0)
  const sd = stddev(x)
  if (!(sd > 1e-9)) return null
  for (let i = 0; i < x.length; i++) x[i] /= sd

  const filtered = bandpass(x, FS, 0.75, 3.4)

  const N = 2048
  const re = new Float64Array(N)
  const im = new Float64Array(N)
  const M = Math.min(x.length, N)
  for (let i = 0; i < M; i++) {
    const w = M > 1 ? 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (M - 1)) : 1
    re[i] = filtered[i] * w
  }
  fft(re, im)

  const bins = N >> 1
  const power = new Float64Array(bins)
  for (let i = 1; i < bins; i++) power[i] = re[i] * re[i] + im[i] * im[i]

  const lo = Math.ceil((0.7 * N) / FS)
  const hi = Math.min(bins - 1, Math.floor((3.3 * N) / FS))
  let peak = -1
  let peakPow = 0
  let bandPow = 0
  for (let i = lo; i <= hi; i++) {
    bandPow += power[i]
    if (power[i] > peakPow) {
      peakPow = power[i]
      peak = i
    }
  }
  if (peak < 0 || bandPow <= 0) return null

  let f = (peak * FS) / N
  if (peak > 1 && peak < bins - 2) {
    const a = Math.log(power[peak - 1] + 1e-20)
    const b = Math.log(power[peak] + 1e-20)
    const c = Math.log(power[peak + 1] + 1e-20)
    const denom = a - 2 * b + c
    if (Math.abs(denom) > 1e-12) {
      const d = (0.5 * (a - c)) / denom
      if (Math.abs(d) < 1) f = ((peak + d) * FS) / N
    }
  }

  const bpm = f * 60
  const halfWindow = Math.max(1, Math.round((0.12 * N) / FS))
  let near = 0
  for (let i = Math.max(lo, peak - halfWindow); i <= Math.min(hi, peak + halfWindow); i++) near += power[i]
  const coherence = bandPow > 0 ? near / bandPow : 0
  const sqi = clamp((coherence - 0.15) / 0.45)

  // Índice de perfusión: componente pulsátil (AC) sobre la continua (DC).
  let mean = 0
  for (let i = 0; i < x0.length; i++) mean += x0[i]
  mean /= x0.length
  const perfusion = mean > 0 ? (stddev(x0) / mean) * 100 : 0

  const peaks = detectPeaks(filtered, FS)
  const rr: number[] = []
  for (let i = 1; i < peaks.length; i++) {
    const d = (peaks[i] - peaks[i - 1]) / FS
    if (d > 0.32 && d < 1.6) rr.push(d)
  }
  let rmssd: number | null = null
  if (rr.length >= 5) {
    let acc = 0
    for (let i = 1; i < rr.length; i++) {
      const d = (rr[i] - rr[i - 1]) * 1000
      acc += d * d
    }
    rmssd = Math.sqrt(acc / (rr.length - 1))
  }

  const seconds = x0.length / FS
  const ready = seconds >= 7 && sqi > 0.22 && bpm > 38 && bpm < 190

  // Normaliza la forma de onda para dibujarla (rango ~[-1, 1]).
  let maxAbs = 1e-9
  for (let i = 0; i < filtered.length; i++) maxAbs = Math.max(maxAbs, Math.abs(filtered[i]))
  const wave = new Float64Array(filtered.length)
  for (let i = 0; i < filtered.length; i++) wave[i] = filtered[i] / maxAbs

  return {
    bpm,
    sqi,
    coherence,
    rmssd,
    perfusion,
    wave,
    seconds,
    ready,
    peaks: peaks.length,
  }
}

/**
 * 0 = calma, 100 = carga alta. Mezcla pulso y variabilidad (HRV).
 * Es un índice orientativo de activación, no un «nivel de estrés»: la HRV
 * medida con la cámara no permite sostener esa afirmación.
 */
export function activationFrom(bpm: number, rmssd: number | null): number {
  const hr = clamp((bpm - 55) / 50)
  let hrv = 0.5
  if (rmssd !== null) hrv = clamp((95 - rmssd) / 70)
  return Math.round(clamp(0.4 * hr + 0.6 * hrv) * 100)
}

export function activationLabel(score: number): { label: string; hint: string } {
  if (score < 32) return { label: 'Calma', hint: 'Pulso bajo y variabilidad alta: el cuerpo está en reposo.' }
  if (score < 64) return { label: 'Activación', hint: 'Sistema listo: ni bloqueado ni desbordado.' }
  return { label: 'Carga alta', hint: 'Pulso alto o variabilidad baja. Respira cuatro dentro, seis fuera y vuelve a medir.' }
}

/**
 * Frecuencia respiratoria a partir de la arritmia sinusal respiratoria.
 * Remuestrea el tacograma de intervalos RR a 4 Hz y busca el pico entre 0,12 y 0,5 Hz.
 */
export type RespirationEstimate = {
  /** Respiraciones por minuto. */
  rpm: number
  /** Verdadero cuando hay ventana suficiente (40 s) para fiarse del número. */
  stable: boolean
  seconds: number
}

/**
 * Respiración por arritmia sinusal respiratoria (RSA).
 *
 * La ventana es de 60 s a propósito: con 20 s, la banda 0,12–0,5 Hz tiene una
 * resolución de 0,05 Hz y el número baila. Con 40 s o más se marca `stable`.
 * Devuelve `null` si aún no hay señal suficiente.
 */
export function estimateRespiration(raw: RawSample[], windowS = 60): RespirationEstimate | null {
  const x0 = resampleWindow(raw, windowS)
  if (!x0) return null
  const x = detrend(x0)
  const sd = stddev(x)
  if (!(sd > 1e-9)) return null
  for (let i = 0; i < x.length; i++) x[i] /= sd

  const filtered = bandpass(x, FS, 0.6, 3.5)
  const peaks = detectPeaks(filtered, FS)
  const rpm = respiratoryRate(peaks, FS)
  if (rpm === null) return null

  const seconds = x0.length / FS
  return { rpm, stable: seconds >= 40 && peaks.length >= 12, seconds }
}

export function respiratoryRate(peaks: number[], fs: number): number | null {
  if (peaks.length < 9) return null
  const times: number[] = []
  const rr: number[] = []
  for (let i = 1; i < peaks.length; i++) {
    const d = (peaks[i] - peaks[i - 1]) / fs
    if (d < 0.32 || d > 1.7) continue
    times.push((peaks[i] + peaks[i - 1]) / (2 * fs))
    rr.push(d)
  }
  if (times.length < 8) return null
  const span = times[times.length - 1] - times[0]
  if (span < 8) return null

  const gridFs = 4
  const n = Math.floor(span * gridFs)
  if (n < 32) return null
  const series = new Float64Array(n)
  let j = 0
  for (let i = 0; i < n; i++) {
    const t = times[0] + i / gridFs
    while (j < times.length - 2 && times[j + 1] < t) j++
    const a = rr[j]
    const b = rr[j + 1] ?? a
    const dt = times[j + 1] - times[j]
    const w = dt > 1e-6 ? (t - times[j]) / dt : 0
    series[i] = a + (b - a) * Math.min(1, Math.max(0, w))
  }
  const det = detrend(series)

  let N = 1
  while (N < n * 2) N <<= 1
  const re = new Float64Array(N)
  const im = new Float64Array(N)
  for (let i = 0; i < n; i++) {
    const w = n > 1 ? 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)) : 1
    re[i] = det[i] * w
  }
  fft(re, im)

  const lo = Math.max(1, Math.ceil((0.12 * N) / gridFs))
  const hi = Math.min((N >> 1) - 1, Math.floor((0.5 * N) / gridFs))
  let best = -1
  let bestPow = 0
  for (let i = lo; i <= hi; i++) {
    const pow = re[i] * re[i] + im[i] * im[i]
    if (pow > bestPow) {
      bestPow = pow
      best = i
    }
  }
  if (best < 0 || bestPow <= 0) return null

  let f = (best * gridFs) / N
  if (best > 1 && best < (N >> 1) - 1) {
    const a = Math.log(re[best - 1] * re[best - 1] + im[best - 1] * im[best - 1] + 1e-20)
    const b = Math.log(bestPow + 1e-20)
    const c = Math.log(re[best + 1] * re[best + 1] + im[best + 1] * im[best + 1] + 1e-20)
    const denom = a - 2 * b + c
    if (Math.abs(denom) > 1e-12) {
      const d = (0.5 * (a - c)) / denom
      if (Math.abs(d) < 1) f = ((best + d) * gridFs) / N
    }
  }

  const breaths = f * 60
  return breaths >= 6 && breaths <= 30 ? breaths : null
}

/**
 * Generador sintético de PPG (para probar sin cámara ni dedo).
 * La calma lleva arritmia respiratoria marcada (RSA); la tensión, casi ninguna.
 */
export function synthSample(t: number, mood: 'calma' | 'activo'): number {
  const f = mood === 'calma' ? 1.05 : 1.55
  const rsa = mood === 'calma' ? 0.55 : 0.14
  const phase = 2 * Math.PI * f * t + rsa * Math.sin(2 * Math.PI * 0.23 * t + 0.5)
  const pulse =
    Math.sin(phase) +
    0.42 * Math.sin(2 * phase + 0.7) +
    0.16 * Math.sin(3 * phase + 1.9) * (mood === 'calma' ? 1 : 1.5)
  const drift = 0.08 * Math.sin(2 * Math.PI * 0.05 * t + 0.4)
  const noise = (Math.random() - 0.5) * (mood === 'calma' ? 0.12 : 0.26)
  return 0.5 + 0.018 * pulse + 0.0022 * drift + 0.0015 * noise
}
