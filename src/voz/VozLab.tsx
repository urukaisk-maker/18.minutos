import { useCallback, useEffect, useRef, useState } from 'react'
import SessionHint from '../session/SessionHint'
import ShareCard from '../share/ShareCard'
import { loadJSON, saveJSON, setDemoActive, trackEvent } from '../session/store'
import { STORAGE_KEYS } from '../site'
import { buildStats, detectPitch, spectralCentroid, voiceProfile, type VoiceStats } from './voice'

const SCRIPT =
  'Esta es mi voz, o lo que queda de ella cuando la convierto en datos. Leo estas frases para que el prototipo mida su tono, su brillo y su cadencia. Después, con treinta minutos más de audio y una GPU de segunda mano, mi voz cabe entera en un archivo local. Nadie la alquila.'
const MAX_SECONDS = 45
const WORDS = SCRIPT.trim().split(/\s+/).length
const VOZ_KEY = STORAGE_KEYS.voz

type SavedVoice = {
  at: number
  f0Median: number
  f0Low: number
  f0High: number
  centroid: number
  wordsPerMinute: number
}

type Phase = 'idle' | 'arming' | 'recording' | 'processing' | 'review'

export default function VozLab() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [stats, setStats] = useState<VoiceStats | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [saved, setSaved] = useState<SavedVoice[]>(() => loadJSON<SavedVoice[]>(VOZ_KEY, []))

  const streamRef = useRef<MediaStream | null>(null)
  const ctxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const f0Ref = useRef<number[]>([])
  const centroidRef = useRef<number[]>([])
  const attemptsRef = useRef(0)
  const startedAt = useRef(0)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const tickRef = useRef<number | null>(null)
  const elapsedTimer = useRef<number | null>(null)
  const stopTimer = useRef<number | null>(null)
  const audioUrlRef = useRef<string | null>(null)

  const killTimers = () => {
    if (tickRef.current) window.clearInterval(tickRef.current)
    if (elapsedTimer.current) window.clearInterval(elapsedTimer.current)
    if (stopTimer.current) window.clearTimeout(stopTimer.current)
    tickRef.current = null
    elapsedTimer.current = null
    stopTimer.current = null
  }

  const teardownAudio = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    ctxRef.current?.close().catch(() => undefined)
    ctxRef.current = null
    analyserRef.current = null
    window.speechSynthesis?.cancel()
    setSpeaking(false)
  }, [])

  useEffect(() => () => {
    killTimers()
    teardownAudio()
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current)
  }, [teardownAudio])

  const reset = useCallback(() => {
    killTimers()
    teardownAudio()
    recorderRef.current = null
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current)
    audioUrlRef.current = null
    setAudioUrl(null)
    setStats(null)
    setPhase('idle')
    setElapsed(0)
    setError(null)
    setPlaying(false)
    f0Ref.current = []
    centroidRef.current = []
    attemptsRef.current = 0
  }, [teardownAudio])

  const drawLive = (analyser: AnalyserNode) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    if (canvas.width !== Math.floor(w * dpr)) {
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const buf = new Float32Array(analyser.fftSize)
    analyser.getFloatTimeDomainData(buf)
    ctx.strokeStyle = 'rgba(124, 199, 255, 0.18)'
    ctx.beginPath()
    ctx.moveTo(0, h / 2)
    ctx.lineTo(w, h / 2)
    ctx.stroke()
    ctx.strokeStyle = '#7cc7ff'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    const step = Math.max(1, Math.floor(buf.length / w))
    for (let i = 0, px = 0; i < buf.length; i += step, px++) {
      const x = (px / (buf.length / step)) * w
      const y = h / 2 - buf[i] * h * 1.4
      if (px === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  /* Grabar o procesar cuenta como actividad: el cronómetro no exige gestos. */
  useEffect(() => {
    const busy = phase === 'recording' || phase === 'processing'
    setDemoActive('voz', busy)
    return () => setDemoActive('voz', false)
  }, [phase])

  const clearSaved = useCallback(() => {
    setSaved([])
    saveJSON(VOZ_KEY, [])
  }, [])

  const start = useCallback(async () => {
    setPhase('arming')
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      })
      streamRef.current = stream
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new AudioCtor()
      ctxRef.current = ctx
      await ctx.resume().catch(() => undefined)
      const src = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 2048
      analyser.smoothingTimeConstant = 0.5
      src.connect(analyser)
      analyserRef.current = analyser

      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported?.(m)) ?? ''
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
      recorderRef.current = rec
      chunksRef.current = []
      f0Ref.current = []
      centroidRef.current = []
      attemptsRef.current = 0
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }
      rec.onstop = () => {
        const dur = Math.max(1, (performance.now() - startedAt.current) / 1000)
        const blob = new Blob(chunksRef.current, { type: mime || 'audio/webm' })
        if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current)
        const url = URL.createObjectURL(blob)
        audioUrlRef.current = url
        setAudioUrl(url)
        const s = buildStats(f0Ref.current, centroidRef.current, attemptsRef.current, dur, WORDS)
        setStats(s)
        setPhase('review')
        if (s) {
          const entry: SavedVoice = {
            at: Date.now(),
            f0Median: s.f0Median,
            f0Low: s.f0Low,
            f0High: s.f0High,
            centroid: s.centroid,
            wordsPerMinute: s.wordsPerMinute,
          }
          setSaved((prev) => {
            const next = [entry, ...prev].slice(0, 10)
            saveJSON(VOZ_KEY, next)
            return next
          })
          trackEvent('voz')
        }
        teardownAudio()
      }
      rec.start(250)
      startedAt.current = performance.now()
      setPhase('recording')
      setElapsed(0)

      const timeBuf = new Float32Array(analyser.fftSize)
      const freqBuf = new Float32Array(analyser.frequencyBinCount)
      tickRef.current = window.setInterval(() => {
        const a = analyserRef.current
        const c = ctxRef.current
        if (!a || !c) return
        a.getFloatTimeDomainData(timeBuf)
        a.getFloatFrequencyData(freqBuf)
        attemptsRef.current++
        let rms = 0
        for (let i = 0; i < timeBuf.length; i += 8) rms += timeBuf[i] * timeBuf[i]
        rms = Math.sqrt(rms / (timeBuf.length / 8))
        const pitch = detectPitch(timeBuf, c.sampleRate)
        if (pitch && pitch > 65 && pitch < 400) f0Ref.current.push(pitch)
        if (rms > 0.01) centroidRef.current.push(spectralCentroid(freqBuf, c.sampleRate, a.fftSize))
        drawLive(a)
      }, 55)

      elapsedTimer.current = window.setInterval(() => {
        const s = (performance.now() - startedAt.current) / 1000
        setElapsed(s)
        if (s >= MAX_SECONDS) stopRef.current?.()
      }, 120)
    } catch (e) {
      const name = (e as DOMException)?.name
      setError(
        name === 'NotAllowedError'
          ? 'Micrófono denegado. Permítelo en el candado de la barra de direcciones y vuelve a intentarlo. Si estás en una vista previa embebida, ábrela en una pestaña nueva.'
          : 'No se pudo abrir el micrófono. Comprueba que no esté en uso por otra app.',
      )
      setPhase('idle')
      teardownAudio()
    }
  }, [teardownAudio])

  const stop = useCallback(() => {
    if (tickRef.current) window.clearInterval(tickRef.current)
    if (elapsedTimer.current) window.clearInterval(elapsedTimer.current)
    tickRef.current = null
    elapsedTimer.current = null
    if (stopTimer.current) window.clearTimeout(stopTimer.current)
    const rec = recorderRef.current
    if (rec && rec.state !== 'inactive') {
      setPhase('processing')
      rec.stop()
    }
  }, [])

  const stopRef = useRef(stop)
  useEffect(() => {
    stopRef.current = stop
  }, [stop])

  const playMine = () => {
    const el = audioRef.current
    if (!el) return
    if (playing) {
      el.pause()
      el.currentTime = 0
      setPlaying(false)
      return
    }
    el.currentTime = 0
    el.play().then(() => setPlaying(true)).catch(() => setPlaying(false))
  }

  const speak = () => {
    const synth = window.speechSynthesis
    if (!synth) return
    if (speaking) {
      synth.cancel()
      setSpeaking(false)
      return
    }
    const u = new SpeechSynthesisUtterance(SCRIPT)
    u.lang = 'es-ES'
    u.rate = 0.98
    u.pitch = stats ? Math.min(1.6, Math.max(0.6, stats.f0Median / 125)) : 1
    const voices = synth.getVoices()
    const es = voices.find((v) => v.lang.toLowerCase().startsWith('es'))
    if (es) u.voice = es
    u.onend = () => setSpeaking(false)
    u.onerror = () => setSpeaking(false)
    synth.cancel()
    synth.speak(u)
    setSpeaking(true)
  }

  const download = () => {
    if (!stats) return
    const blob = new Blob([JSON.stringify(voiceProfile(stats), null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'perfil-de-voz.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  }

  const recording = phase === 'recording'
  const progress = Math.min(1, elapsed / MAX_SECONDS)
  const statusText =
    phase === 'recording'
      ? `grabando · ${elapsed.toFixed(1)} s`
      : phase === 'arming'
        ? 'abriendo micrófono'
        : phase === 'processing'
          ? 'analizando en local'
          : phase === 'review'
            ? 'perfil listo · sin subir nada'
            : 'micrófono en reposo'

  return (
    <div className="lab voice-lab">
      <div className="lab-bar">
        <div className="lab-state">
          <span className={`dot ${recording ? 'live-blue' : ''}`} />
          <span className="mono">{statusText}</span>
          <span className="mono dim">{phase === 'review' ? 'audio local' : '16 kHz+ · opus'}</span>
        </div>
        <div className="lab-actions">
          {phase === 'idle' && <button className="btn btn-accent" onClick={start}>Empezar a grabar</button>}
          {phase === 'arming' && <button className="btn" disabled>Abriendo…</button>}
          {recording && <button className="btn" onClick={stop}>Parar y medir</button>}
          {(phase === 'review' || phase === 'processing') && <button className="btn" onClick={reset}>Otra toma</button>}
        </div>
      </div>

      {error && <p className="alert">{error}</p>}

      <div className="voice-grid">
        <div className="voice-main">
          <ol className="stepper mono">
            <li className={phase === 'recording' ? 'on' : phase === 'review' || phase === 'processing' ? 'done' : ''}>01 grabar</li>
            <li className={phase === 'review' || phase === 'processing' ? 'on' : ''}>02 medir</li>
            <li className={phase === 'review' ? 'on' : ''}>03 comparar</li>
          </ol>

          <div className="script-card">
            <span className="mono dim tiny">lee esto en voz alta, con tu tono normal</span>
            <p className="script">{SCRIPT}</p>
            <div className="rec-progress" aria-hidden="true">
              <i style={{ width: `${progress * 100}%` }} />
            </div>
            <div className="rec-meta mono dim tiny">
              <span>{WORDS} palabras</span>
              <span>{MAX_SECONDS} s máximo</span>
              <span>{recording ? 'rec · opus' : 'listo'}</span>
            </div>
          </div>

          <canvas ref={canvasRef} className="voice-wave" aria-hidden="true" />

          <SessionHint active={phase === 'recording' || (phase === 'review' && stats !== null)} />

          <div className="voice-controls">
            <button className={`btn ${playing ? 'is-on' : ''}`} onClick={playMine} disabled={!audioUrl}>
              {playing ? 'Parar grabación' : 'Escuchar mi grabación'}
            </button>
            <button className={`btn ${speaking ? 'is-on' : ''}`} onClick={speak} disabled={!stats}>
              {speaking ? 'Parar síntesis' : 'Voz aproximada (navegador)'}
            </button>
            <button className="btn ghost" onClick={download} disabled={!stats}>Exportar perfil .json</button>
            <ShareCard
              makeInput={() =>
                stats
                  ? {
                      kind: 'voz' as const,
                      data: {
                        f0Median: stats.f0Median,
                        f0Low: stats.f0Low,
                        f0High: stats.f0High,
                        centroid: stats.centroid,
                        wordsPerMinute: stats.wordsPerMinute,
                        histogram: stats.histogram,
                      },
                    }
                  : null
              }
              disabled={!stats}
              disabledHint="Graba una toma para tener perfil de voz"
            />
            {audioUrl && (
              <audio ref={audioRef} src={audioUrl} onEnded={() => setPlaying(false)} hidden />
            )}
          </div>
          <p className="fine">
            La síntesis del navegador no clona tu voz: solo aproxima tono y velocidad a tu perfil. Un clon real
            necesita 20–30 minutos de audio limpio y un modelo entrenado (Piper, XTTS) corriendo en tu máquina.
          </p>
        </div>

        <aside className="voice-readout">
          <div className="voice-metrics">
            <div>
              <span className="mono dim tiny">tono fundamental</span>
              <b className="mono big">{stats ? Math.round(stats.f0Median) : '––'}<small>Hz</small></b>
            </div>
            <div>
              <span className="mono dim tiny">brillo espectral</span>
              <b className="mono big">{stats ? Math.round(stats.centroid) : '––'}<small>Hz</small></b>
            </div>
            <div>
              <span className="mono dim tiny">rango p10–p90</span>
              <b className="mono mid">{stats ? `${Math.round(stats.f0Low)}–${Math.round(stats.f0High)}` : '––'}<small>Hz</small></b>
            </div>
            <div>
              <span className="mono dim tiny">cadencia</span>
              <b className="mono mid">{stats ? stats.wordsPerMinute : '––'}<small>ppm</small></b>
            </div>
          </div>

          <div className="histogram">
            <span className="mono dim tiny">huella de tono · 70–350 Hz</span>
            <div className="hist-bars" aria-hidden="true">
              {(stats?.histogram ?? new Array(24).fill(0.02)).map((v, i) => (
                <i key={i} style={{ height: `${Math.max(3, v * 100)}%` }} />
              ))}
            </div>
            <div className="hist-axis mono dim tiny"><span>70</span><span>210</span><span>350</span></div>
          </div>

          <div className="saved-block">
            <span className="mono dim tiny">tus perfiles · {saved.length}</span>
            {saved.length > 0 ? (
              <b className="mono">
                {Math.round(saved.reduce((a, v) => a + v.f0Median, 0) / saved.length)} Hz de media
              </b>
            ) : (
              <span className="mono dim tiny">se guardan en tu navegador, sin subir nada</span>
            )}
            {saved.length > 0 && (
              <button className="btn tiny-btn ghost" onClick={clearSaved}>
                Borrar
              </button>
            )}
          </div>

          <dl className="profile mono">
            <div><dt>voz detectada</dt><dd>{stats ? `${Math.round(stats.voicedRatio * 100)}%` : '—'}</dd></div>
            <div><dt>muestras de tono</dt><dd>{stats ? stats.samples : '—'}</dd></div>
            <div><dt>duración útil</dt><dd>{stats ? `${stats.duration.toFixed(1)} s` : '—'}</dd></div>
            <div><dt>salida</dt><dd>local / 0 uploads</dd></div>
          </dl>

          <div className="privacy-card">
            <span className="mono tiny">por qué siglo 3000</span>
            <p>La voz deja de ser un dato biométrico que se alquila. El perfil se queda en tu disco.</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
