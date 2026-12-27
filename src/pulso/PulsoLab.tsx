import { useCallback, useEffect, useRef, useState } from 'react'
import {
  FS,
  bandpass,
  detrend,
  resampleWindow,
  stddev,
  activationFrom,
  activationLabel,
  synthSample,
  type RawSample,
  type RespirationEstimate,
} from './ppg'
import { createPPGClient } from './ppgClient'
import SessionHint from '../session/SessionHint'
import ShareCard from '../share/ShareCard'
import { loadJSON, saveJSON, setDemoActive, trackEvent } from '../session/store'
import { STORAGE_KEYS } from '../site'

type Mode = 'idle' | 'camera' | 'sim'
type Status = 'idle' | 'starting' | 'live' | 'error'

type Reading = {
  bpm: number
  sqi: number
  rmssd: number | null
  perfusion: number
  activation: number
  ready: boolean
}

type SavedReading = {
  at: number
  bpm: number
  rmssd: number | null
  respiration: number | null
  activation: number
}

const ACCENT = '#ff6482'
const PULSO_KEY = STORAGE_KEYS.pulso

function camErrorMessage(e: unknown): string {
  const err = e as DOMException | undefined
  const secure = typeof window !== 'undefined' && (window.isSecureContext || location.hostname === 'localhost')
  if (!secure) return 'La cámara necesita HTTPS. Abre esta página en https:// o en localhost.'
  switch (err?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Permiso denegado. En el candado de la barra de direcciones puedes volver a permitir la cámara. Si estás en una vista previa embebida, ábrela en una pestaña nueva.'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No encuentro ninguna cámara en este dispositivo. Prueba el modo sintético.'
    case 'NotReadableError':
      return 'La cámara está ocupada por otra aplicación. Ciérrala y vuelve a intentarlo.'
    default:
      return 'No se pudo abrir la cámara. Prueba el modo sintético mientras lo revisas.'
  }
}

export default function PulsoLab() {
  const [mode, setMode] = useState<Mode>('idle')
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<string | null>(null)
  const [reading, setReading] = useState<Reading | null>(null)
  const [history, setHistory] = useState<number[]>([])
  const [mood, setMood] = useState<'calma' | 'activo'>('calma')
  const [torch, setTorch] = useState<{ supported: boolean; on: boolean }>({ supported: false, on: false })
  const [elapsed, setElapsed] = useState(0)
  const [saved, setSaved] = useState<SavedReading[]>(() => loadJSON<SavedReading[]>(PULSO_KEY, []))
  const [resp, setResp] = useState<RespirationEstimate | null>(null)

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const waveRef = useRef<HTMLCanvasElement | null>(null)
  const sampleCanvas = useRef<HTMLCanvasElement | null>(null)
  const rawRef = useRef<RawSample[]>([])
  const streamRef = useRef<MediaStream | null>(null)
  const moodRef = useRef(mood)
  const emaBpm = useRef<number | null>(null)
  const emaActivation = useRef<number | null>(null)
  const lastHistory = useRef(0)
  const lastSave = useRef(0)
  const startedAt = useRef(0)
  const bpmRef = useRef<number | null>(null)
  const readingRef = useRef<Reading | null>(null)
  const respRef = useRef<RespirationEstimate | null>(null)

  useEffect(() => {
    moodRef.current = mood
  }, [mood])

  /* Cámara o demo en marcha: actividad real aunque no haya gestos. */
  useEffect(() => {
    setDemoActive('pulso', mode !== 'idle')
    return () => setDemoActive('pulso', false)
  }, [mode])

  const persist = useCallback((r: Reading) => {
    const entry: SavedReading = {
      at: Date.now(),
      bpm: r.bpm,
      rmssd: r.rmssd,
      respiration: respRef.current?.rpm ?? null,
      activation: r.activation,
    }
    setSaved((prev) => {
      const next = [entry, ...prev].slice(0, 10)
      saveJSON(PULSO_KEY, next)
      return next
    })
    trackEvent('pulso')
  }, [])

  /** Onda corta filtrada para la tarjeta: se calcula al pulsar, no en cada render. */
  const cardWave = (): number[] | null => {
    const x0 = resampleWindow(rawRef.current, 6, FS)
    if (!x0 || x0.length < 30) return null
    const base = detrend(x0)
    const sd = stddev(base) || 1
    const norm = new Float64Array(base.length)
    for (let i = 0; i < base.length; i++) norm[i] = base[i] / sd
    const filt = bandpass(norm, FS, 0.75, 3.4)
    let max = 1e-9
    for (let i = 0; i < filt.length; i++) max = Math.max(max, Math.abs(filt[i]))
    const step = Math.max(1, Math.floor(filt.length / 300))
    const out: number[] = []
    for (let i = 0; i < filt.length; i += step) out.push(filt[i] / max)
    return out
  }

  const cardInput = () => {
    const r = readingRef.current
    if (!r?.ready) return null
    return {
      kind: 'pulso' as const,
      data: {
        bpm: r.bpm,
        sqi: r.sqi,
        rmssd: r.rmssd,
        respiration: respRef.current?.rpm ?? null,
        perfusion: r.perfusion,
        activation: r.activation,
        wave: cardWave(),
      },
    }
  }

  const clearHistory = useCallback(() => {
    setSaved([])
    saveJSON(PULSO_KEY, [])
  }, [])

  const stop = useCallback(() => {
    if (readingRef.current?.ready && Date.now() - lastSave.current > 15000) persist(readingRef.current)
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    rawRef.current = []
    emaBpm.current = null
    emaActivation.current = null
    lastHistory.current = 0
    setMode('idle')
    setStatus('idle')
    setReading(null)
    setHistory([])
    setTorch({ supported: false, on: false })
    setElapsed(0)
    setError(null)
    setResp(null)
    respRef.current = null
  }, [persist])

  useEffect(() => () => stop(), [stop])

  const startSim = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    rawRef.current = []
    emaBpm.current = null
    emaActivation.current = null
    lastHistory.current = 0
    startedAt.current = performance.now()
    setReading(null)
    setHistory([])
    setMode('sim')
    setStatus('live')
    setError(null)
    setTorch({ supported: false, on: false })
    setElapsed(0)
  }, [])

  const startCamera = useCallback(async () => {
    setMode('camera')
    setStatus('starting')
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      })
      streamRef.current = stream
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        await video.play().catch(() => undefined)
      }
      rawRef.current = []
        emaBpm.current = null
      emaActivation.current = null
      lastHistory.current = 0
      startedAt.current = performance.now()
      setReading(null)
      setHistory([])
      setStatus('live')
      const track = stream.getVideoTracks()[0]
      const caps = track?.getCapabilities?.() as (MediaTrackCapabilities & { torch?: boolean }) | undefined
      setTorch({ supported: Boolean(caps?.torch), on: false })
    } catch (e) {
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
      setError(camErrorMessage(e))
      setMode('sim')
      setStatus('live')
      startedAt.current = performance.now()
    }
  }, [])

  const toggleTorch = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0]
    if (!track) return
    const next = !torch.on
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as unknown as MediaTrackConstraintSet] })
      setTorch((t) => ({ ...t, on: next }))
    } catch {
      setTorch({ supported: false, on: false })
    }
  }, [torch.on])

  /* Bucle de captura: cámara o generador sintético, a 30 Hz. */
  useEffect(() => {
    if (mode === 'idle') return
    let raf = 0
    let lastSample = 0
    const interval = 1000 / 30

    const readCamera = (): number | null => {
      const video = videoRef.current
      if (!video || video.readyState < 2) return null
      let canvas = sampleCanvas.current
      if (!canvas) {
        canvas = document.createElement('canvas')
        canvas.width = 64
        canvas.height = 48
        sampleCanvas.current = canvas
      }
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return null
      ctx.drawImage(video, 0, 0, 64, 48)
      const { data } = ctx.getImageData(0, 0, 64, 48)
      let sr = 0
      let sg = 0
      let sb = 0
      let n = 0
      for (let y = 14; y < 34; y++) {
        for (let x = 18; x < 46; x++) {
          const i = (y * 64 + x) * 4
          sr += data[i]
          sg += data[i + 1]
          sb += data[i + 2]
          n++
        }
      }
      const total = sr + sg + sb
      if (n === 0 || total <= 0) return null
      return sr / total
    }

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (now - lastSample < interval) return
      lastSample = now
      const t = now / 1000
      let v: number | null = null
      if (mode === 'camera') v = readCamera()
      else v = synthSample(t, moodRef.current)
      if (v === null || Number.isNaN(v)) return
      const raw = rawRef.current
      raw.push({ t, v })
      while (raw.length > 2 && raw[0].t < t - 65) raw.shift()

      const canvas = waveRef.current
      if (!canvas) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w === 0 || h === 0) return
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr)
        canvas.height = Math.floor(h * dpr)
      }
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      ctx.strokeStyle = 'rgba(180, 230, 210, 0.08)'
      ctx.lineWidth = 1
      for (let gx = 0; gx <= 8; gx++) {
        const px = (gx / 8) * w
        ctx.beginPath()
        ctx.moveTo(px, 0)
        ctx.lineTo(px, h)
        ctx.stroke()
      }
      for (let gy = 0; gy <= 4; gy++) {
        const py = (gy / 4) * h
        ctx.beginPath()
        ctx.moveTo(0, py)
        ctx.lineTo(w, py)
        ctx.stroke()
      }

      const x0 = resampleWindow(raw, 8, FS)
      if (!x0 || x0.length < 40) {
        ctx.strokeStyle = 'rgba(255, 100, 130, 0.35)'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(0, h / 2)
        for (let i = 0; i < 80; i++) {
          const x = (i / 79) * w
          ctx.lineTo(x, h / 2 + Math.sin(i * 0.4 + t * 2) * 1.2)
        }
        ctx.stroke()
        return
      }

      const base = detrend(x0)
      const sd = stddev(base) || 1
      const n = base.length
      const norm = new Float64Array(n)
      let maxRaw = 1e-9
      for (let i = 0; i < n; i++) {
        norm[i] = base[i] / sd
        maxRaw = Math.max(maxRaw, Math.abs(norm[i]))
      }
      const filt = bandpass(norm, FS, 0.75, 3.4)
      let maxFilt = 1e-9
      for (let i = 0; i < n; i++) maxFilt = Math.max(maxFilt, Math.abs(filt[i]))

      const trace = (data: Float64Array, scale: number, amp: number) => {
        ctx.beginPath()
        for (let i = 0; i < n; i++) {
          const x = (i / (n - 1)) * w
          const v = Math.max(-1.4, Math.min(1.4, data[i] / scale))
          const y = h / 2 - v * (h * amp)
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.stroke()
      }

      // señal cruda, tenue
      ctx.strokeStyle = 'rgba(255, 210, 216, 0.24)'
      ctx.lineWidth = 1.2
      trace(norm, maxRaw, 0.3)

      // señal filtrada, con brillo
      const grad = ctx.createLinearGradient(0, 0, w, 0)
      grad.addColorStop(0, 'rgba(255, 100, 130, 0.2)')
      grad.addColorStop(0.35, ACCENT)
      grad.addColorStop(1, '#ffd0a8')
      ctx.strokeStyle = grad
      ctx.lineWidth = 2
      ctx.lineJoin = 'round'
      ctx.shadowColor = 'rgba(255, 100, 130, 0.55)'
      ctx.shadowBlur = 12
      trace(filt, maxFilt, 0.36)
      ctx.shadowBlur = 0

      // etiquetas y BPM en vivo
      ctx.font = '10px "JetBrains Mono", ui-monospace, monospace'
      ctx.textAlign = 'left'
      ctx.fillStyle = 'rgba(233, 243, 236, 0.38)'
      ctx.fillText('cruda', 12, 16)
      ctx.fillStyle = 'rgba(255, 100, 130, 0.85)'
      ctx.fillText('filtrada 0,75–3,4 Hz', 12, 30)
      if (bpmRef.current) {
        ctx.textAlign = 'right'
        ctx.fillStyle = ACCENT
        ctx.font = '600 22px "JetBrains Mono", ui-monospace, monospace'
        ctx.fillText(String(bpmRef.current), w - 42, 26)
        ctx.font = '10px "JetBrains Mono", ui-monospace, monospace'
        ctx.fillStyle = 'rgba(233, 243, 236, 0.55)'
        ctx.fillText('ppm', w - 12, 26)
        ctx.textAlign = 'left'
      }
    }

    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [mode])

  /* Análisis periódico: worker si el navegador lo permite, hilo principal si no. */
  useEffect(() => {
    if (mode === 'idle') return
    const client = createPPGClient()
    const unsubscribe = client.onResult(({ analysis: a, respiration }) => {
      if (!a) return
      if (!a.ready) {
        setReading((prev) => {
          const next = prev ? { ...prev, ready: false, sqi: a.sqi } : null
          readingRef.current = next
          return next
        })
        return
      }
      emaBpm.current = emaBpm.current === null ? a.bpm : emaBpm.current * 0.72 + a.bpm * 0.28
      const actRaw = activationFrom(emaBpm.current, a.rmssd)
      emaActivation.current = emaActivation.current === null ? actRaw : emaActivation.current * 0.8 + actRaw * 0.2
      const next: Reading = {
        bpm: Math.round(emaBpm.current),
        sqi: a.sqi,
        rmssd: a.rmssd,
        perfusion: a.perfusion,
        activation: Math.round(emaActivation.current),
        ready: true,
      }
      readingRef.current = next
      bpmRef.current = next.bpm
      setReading(next)
      if (respiration) {
        respRef.current = respiration
        setResp(respiration)
      }
      if (Date.now() - lastSave.current > 60000) {
        lastSave.current = Date.now()
        persist(next)
      }
      const now = performance.now()
      if (now - lastHistory.current > 1200) {
        lastHistory.current = now
        setHistory((h) => [...h.slice(-59), Math.round(emaBpm.current ?? a.bpm)])
      }
    })
    const id = window.setInterval(() => client.analyze(rawRef.current), 420)
    return () => {
      window.clearInterval(id)
      client.stop()
      unsubscribe()
      client.dispose()
    }
  }, [mode, persist])

  useEffect(() => {
    if (mode === 'idle') return
    const id = window.setInterval(() => {
      setElapsed(Math.floor((performance.now() - startedAt.current) / 1000))
    }, 500)
    return () => window.clearInterval(id)
  }, [mode])

  const live = mode !== 'idle'
  const quality = reading ? Math.round(reading.sqi * 100) : 0
  const activation = reading?.activation ?? 0
  const info = activationLabel(activation)
  const guidance = !live
    ? 'Pon la yema del dedo sobre la cámara trasera —tapándola entera— y quédate quieto.'
    : !reading
      ? elapsed < 7
        ? 'Buscando pulso… mantén el dedo fijo y sin apretar.'
        : 'Aún no hay ritmo claro: tapa del todo la cámara y enciende la linterna.'
      : !reading.ready
        ? 'Señal débil. Presiona suavemente, sin mover, y evita la luz parpadeante.'
        : 'Midiendo en local. Nada de esto sale de tu navegador.'

  const gauge = 2 * Math.PI * 46
  const dash = (activation / 100) * gauge

  return (
    <div className="lab pulse-lab">
      <div className="lab-bar">
        <div className="lab-state">
          <span className={`dot ${status === 'live' ? 'live' : ''} ${status === 'error' ? 'err' : ''}`} />
          <span className="mono">
            {status === 'live' ? (mode === 'camera' ? 'cámara activa' : 'señal sintética') : status === 'starting' ? 'abriendo cámara' : status === 'error' ? 'cámara no disponible' : 'en espera'}
          </span>
          {live && <span className="mono dim">t+{String(Math.floor(elapsed / 60)).padStart(2, '0')}:{String(elapsed % 60).padStart(2, '0')}</span>}
        </div>
        <div className="lab-actions">
          {!live || mode === 'sim' ? (
            <button className="btn btn-accent" onClick={startCamera} disabled={status === 'starting'}>
              {status === 'starting' ? 'Abriendo…' : 'Activar cámara'}
            </button>
          ) : (
            <button className="btn" onClick={stop}>Detener</button>
          )}
          <button className={`btn ${mode === 'sim' ? 'is-on' : ''}`} onClick={mode === 'sim' ? stop : startSim}>
            {mode === 'sim' ? 'Parar demo' : 'Modo demo'}
          </button>
        </div>
      </div>

      {error && <p className="alert">{error}</p>}

      <div className="pulse-grid">
        <div className="pulse-screen">
          <video ref={videoRef} className="cam" playsInline muted aria-label="Vídeo de la cámara" />
          {mode === 'camera' && (
            <div className="cam-badge mono">
              <span className="dot live" /> REC · PPG
            </div>
          )}
          {!live && (
            <div className="screen-empty">
              <div className="finger-hint" aria-hidden="true" />
              <p className="mono dim">sin señal</p>
            </div>
          )}
          <canvas ref={waveRef} className="wave" />
          <div className="screen-foot">
            <span
              className="mono dim"
              title="20 s es la ventana de la FFT del pulso; la respiración usa 60 s y la HRV 72 s."
            >
              R/(R+G+B) · 30 Hz · FFT 20 s
            </span>
            <span className="mono">{live ? `SQI ${quality}%` : 'SQI —'}</span>
          </div>
          <div className="sqi-bar" aria-hidden="true">
            <i style={{ width: `${quality}%` }} />
          </div>
        </div>

        <aside className="pulse-readout">
          <SessionHint active={Boolean(reading?.ready)} />
          <div className="bpm">
            <span className="bpm-num mono">{reading?.ready ? reading.bpm : '––'}</span>
            <span className="bpm-unit mono">ppm</span>
            <span className="bpm-label mono dim">frecuencia</span>
          </div>

          <div className="activation-block">
            <div className="gauge">
              <svg viewBox="0 0 120 120" role="img" aria-label={`Índice de activación ${activation} de 100`}>
                <circle cx="60" cy="60" r="46" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
                <circle
                  cx="60"
                  cy="60"
                  r="46"
                  fill="none"
                  stroke={ACCENT}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${dash} ${gauge}`}
                  transform="rotate(-90 60 60)"
                  style={{ transition: 'stroke-dasharray 600ms ease' }}
                />
              </svg>
              <div className="gauge-center">
                <span className="mono gauge-num">{reading?.ready ? activation : '––'}</span>
                <span className="mono dim tiny">activación</span>
              </div>
            </div>
            <div className="activation-copy">
              <p className="activation-label">{reading?.ready ? info.label : 'Sin lectura'}</p>
              <p className="dim small">{reading?.ready ? info.hint : 'Necesitamos unos segundos de señal limpia para estimar pulso y variabilidad cardíaca.'}</p>
              <ul className="metrics mono">
                <li><span className="dim">HRV RMSSD</span><b>{reading?.rmssd ? `${Math.round(reading.rmssd)} ms` : '—'}</b></li>
                <li>
                  <span className="dim">respiración (RSA)</span>
                  <b>
                    {resp ? `${Math.round(resp.rpm)} rpm` : '—'}
                    {resp && !resp.stable && <em className="unstable"> inestable</em>}
                  </b>
                </li>
                <li>
                  <span className="dim" title="AC/DC de la señal cruda: relativa, no es el índice de perfusión clínico.">
                    perfusión relativa
                  </span>
                  <b>{reading?.ready ? `${reading.perfusion.toFixed(2)} %` : '—'}</b>
                </li>
                <li><span className="dim">modelo</span><b>reglas + FFT</b></li>
              </ul>
              <p className="metric-hint mono dim tiny">
                índice orientativo: mezcla pulso y HRV, no mide estrés clínico
              </p>
              <p className="metric-hint mono dim tiny">
                ventanas: 20 s (FFT) · 60 s (respiración) · 72 s (HRV)
              </p>
              {resp && !resp.stable && (
                <p className="metric-hint mono dim tiny">
                  respiración: {Math.round(resp.seconds)} s de ventana · se estabiliza a partir de 40 s
                </p>
              )}
            </div>
          </div>

          <div className="history">
            <span className="mono dim tiny">últimos 72 s · HRV</span>
            <svg viewBox="0 0 240 48" preserveAspectRatio="none" aria-label="Historial de frecuencia cardíaca">
              <line x1="0" y1="24" x2="240" y2="24" stroke="rgba(255,255,255,0.07)" strokeWidth="1" />
              {history.length > 1 && (
                <polyline
                  points={history
                    .map((b, i) => `${(i / Math.max(1, history.length - 1)) * 240},${44 - Math.min(1, Math.max(0, (b - 45) / 90)) * 40}`)
                    .join(' ')}
                  fill="none"
                  stroke={ACCENT}
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              )}
              {history.length > 0 && (
                <circle
                  cx={230}
                  cy={44 - Math.min(1, Math.max(0, (history[history.length - 1] - 45) / 90)) * 40}
                  r="2.5"
                  fill={ACCENT}
                />
              )}
            </svg>
          </div>

          <ShareCard
            makeInput={cardInput}
            disabled={!reading?.ready}
            disabledHint="Mide unos segundos de señal antes de crear la tarjeta"
          />

          <div className="saved-block">
            <span className="mono dim tiny">tus mediciones · {saved.length}</span>
            {saved.length > 0 ? (
              <b className="mono">
                {Math.round(saved.reduce((acc, s) => acc + s.bpm, 0) / saved.length)} ppm de media
              </b>
            ) : (
              <span className="mono dim tiny">se guardan en tu navegador</span>
            )}
            {saved.length > 0 && (
              <button className="btn tiny-btn ghost" onClick={clearHistory}>
                Borrar
              </button>
            )}
          </div>

          {mode === 'sim' && (
            <div className="mood-switch" role="group" aria-label="Estado simulado">
              <span className="mono dim tiny">simular</span>
              <button className={mood === 'calma' ? 'chip on' : 'chip'} onClick={() => setMood('calma')}>calma</button>
              <button className={mood === 'activo' ? 'chip on' : 'chip'} onClick={() => setMood('activo')}>tensión</button>
            </div>
          )}

          <p className="guidance">{guidance}</p>

          <div className="pulse-tools">
            {mode === 'camera' && torch.supported && (
              <button className={`btn small ${torch.on ? 'is-on' : ''}`} onClick={toggleTorch}>
                {torch.on ? 'Linterna on' : 'Linterna'}
              </button>
            )}
            <span className="mono dim tiny">
              {mode === 'camera' ? 'señal: cámara trasera · local' : mode === 'sim' ? 'señal: generador sintético' : 'sin hardware dedicado'}
            </span>
          </div>
        </aside>
      </div>
    </div>
  )
}
