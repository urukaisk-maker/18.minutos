import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FS,
  analyzePPG,
  bandpass,
  detrend,
  estimateRespiration,
  respiratoryRate,
  resampleWindow,
  stddev,
  synthSample,
  type RawSample,
} from '../src/pulso/ppg.ts'

/** Genera 25 s de señal sintética muestreada a 30 Hz. */
function synth(mood: 'calma' | 'activo', seconds = 25): RawSample[] {
  const out: RawSample[] = []
  for (let i = 0; i < seconds * FS; i++) {
    const t = (i + 0.5) / FS
    out.push({ t, v: synthSample(t, mood) })
  }
  return out
}

test('analyzePPG encuentra un pulso plausible en reposo', () => {
  const a = analyzePPG(synth('calma'))
  assert.ok(a, 'debería devolver un análisis')
  assert.equal(a.ready, true)
  assert.ok(a.bpm > 50 && a.bpm < 80, `bpm fuera de rango: ${a.bpm}`)
  assert.ok(a.sqi > 0.5, `SQI bajo: ${a.sqi}`)
  assert.ok(a.peaks >= 15, `pocos picos: ${a.peaks}`)
})

test('el modo activo sube el pulso y baja la HRV', () => {
  const calma = analyzePPG(synth('calma'))
  const activo = analyzePPG(synth('activo'))
  assert.ok(calma && activo)
  assert.ok(activo.bpm > calma.bpm + 15, `esperaba pulso más alto: ${activo.bpm} vs ${calma.bpm}`)
  assert.ok(calma.rmssd !== null && activo.rmssd !== null)
  assert.ok(activo.rmssd < calma.rmssd, `esperaba menos HRV: ${activo.rmssd} vs ${calma.rmssd}`)
})

test('la perfusión relativa queda en un rango razonable', () => {
  const a = analyzePPG(synth('calma'))
  assert.ok(a)
  assert.ok(a.perfusion > 0 && a.perfusion < 100, `perfusión fuera de rango: ${a.perfusion}`)
})

test('la respiración se marca inestable con ventana corta', () => {
  const corta = estimateRespiration(synth('calma', 20))
  assert.ok(corta)
  assert.equal(corta.stable, false)
  assert.ok(corta.seconds <= 21)
})

test('la respiración se estabiliza con 60 s de señal', () => {
  const larga = estimateRespiration(synth('calma', 62))
  assert.ok(larga)
  assert.equal(larga.stable, true)
  assert.ok(larga.rpm > 8 && larga.rpm < 22, `rpm fuera de rango: ${larga.rpm}`)
})

test('respiratoryRate necesita suficientes picos', () => {
  assert.equal(respiratoryRate([], FS), null)
  assert.equal(respiratoryRate([10, 40, 70], FS), null)
})

test('respiratoryRate mide una modulación conocida', () => {
  // Picos cada 0,8 s (75 ppm) cuya amplitud se modula a 0,2 Hz (12 rpm).
  const peaks: number[] = []
  const fs = 30
  const beat = 0.8
  const respHz = 0.2
  for (let k = 0; k < 40; k++) {
    const t = k * beat
    const interval = beat * (1 + 0.12 * Math.sin(2 * Math.PI * respHz * t))
    const idx = Math.round((t + interval) * fs)
    peaks.push(idx)
  }
  const rr = respiratoryRate(peaks, fs)
  assert.ok(rr !== null)
  assert.ok(Math.abs(rr - 12) < 3, `esperaba ~12 rpm, salió ${rr}`)
})

test('bandpass elimina la continua y deja la banda cardiaca', () => {
  const n = 600
  const flat = new Float64Array(n).fill(3)
  assert.ok(stddev(bandpass(detrend(flat), FS, 0.75, 3.4)) < 1e-6)
})

test('resampleWindow devuelve una rejilla uniforme', () => {
  const g = resampleWindow(synth('calma', 10), 8, FS)
  assert.ok(g)
  assert.equal(g.length, 8 * FS)
  assert.ok(g.every((v) => Number.isFinite(v)))
})
