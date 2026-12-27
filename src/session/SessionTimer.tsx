import { useEffect, useState, useSyncExternalStore } from 'react'
import Modal from '../ui/Modal'
import {
  SESSION_SECONDS,
  elapsedSeconds,
  getSession,
  heartbeat,
  isIdle,
  markSummaryShown,
  resetSession,
  startSession,
  subscribeSession,
  touch,
} from './store'

const MILESTONES = [
  { at: 4 * 60, text: 'Cuatro minutos: la señal ya debería estar limpia. Mira la calidad, no el número.' },
  { at: 12 * 60, text: 'Doce minutos: con HRV y respiración puedes distinguir calma de activación.' },
  { at: 18 * 60, text: 'Dieciocho minutos: sesión completa. Esto es todo lo que da de sí un capítulo.' },
]

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'scroll', 'touchstart'] as const

export default function SessionTimer() {
  const session = useSyncExternalStore(subscribeSession, getSession, getSession)
  const [now, setNow] = useState(() => Date.now())
  const [open, setOpen] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  useEffect(() => {
    const id = window.setInterval(() => {
      heartbeat()
      setNow(Date.now())
    }, 1000)
    return () => window.clearInterval(id)
  }, [])

  /* Cualquier gesto mantiene vivo el reloj; sin gestos 5 min, se pausa. */
  useEffect(() => {
    const onActivity = () => touch()
    ACTIVITY_EVENTS.forEach((event) => window.addEventListener(event, onActivity, { passive: true }))
    return () => ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, onActivity))
  }, [])

  const elapsed = Math.min(SESSION_SECONDS, elapsedSeconds())
  const remaining = SESSION_SECONDS - elapsed
  const progress = elapsed / SESSION_SECONDS
  const started = session.startedAt !== null
  const done = started && remaining === 0
  const idle = started && !done && isIdle(now)
  const milestone = [...MILESTONES].reverse().find((m) => elapsed >= m.at)
  const total = session.counts.pulso + session.counts.voz + session.counts.jardin

  useEffect(() => {
    if (!done || session.summaryShown) return
    markSummaryShown()
    setOpen(true)
  }, [done, session.summaryShown])

  const mm = String(Math.floor(remaining / 60)).padStart(2, '0')
  const ss = String(remaining % 60).padStart(2, '0')
  const elapsedLabel = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`
  const minutesLeft = Math.ceil(remaining / 60)
  const announce = done
    ? 'Sesión completa.'
    : idle
      ? `Sesión en pausa. Faltan ${minutesLeft} minutos.`
      : started
        ? `Faltan ${minutesLeft} minutos.`
        : 'Sesión de 18 minutos sin empezar.'

  const stateLabel = !started ? 'empezar' : done ? 'hecho' : idle ? 'en pausa' : 'quedan'

  return (
    <>
      <button
        type="button"
        className={`session-timer ${started ? 'is-running' : ''} ${idle ? 'is-idle' : ''} ${done ? 'is-done' : ''}`}
        onClick={() => {
          if (!started) {
            startSession()
            return
          }
          startSession()
          setConfirmReset(false)
          setOpen(true)
        }}
        aria-label={
          !started
            ? 'Empezar la sesión de 18 minutos'
            : done
              ? 'Sesión de 18 minutos completada. Abrir resumen.'
              : `Sesión de 18 minutos, quedan ${minutesLeft} minutos. Abrir resumen.`
        }
      >
        <svg viewBox="0 0 36 36" className="session-ring" aria-hidden="true">
          <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="3" />
          <circle
            cx="18"
            cy="18"
            r="15"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={`${progress * 94.25} 94.25`}
            transform="rotate(-90 18 18)"
            style={{ transition: 'stroke-dasharray 0.6s linear' }}
          />
        </svg>
        <span className="session-text" aria-hidden="true">
          <span className="mono session-time">{started ? `${mm}:${ss}` : '18:00'}</span>
          <span className="mono session-label">{stateLabel}</span>
        </span>
      </button>

      <span className="sr-only" role="timer" aria-live="polite" aria-atomic="true">
        {announce}
      </span>

      <span className="sr-only" aria-live="polite">
        {milestone ? milestone.text : ''}
      </span>

      <Modal
        open={open}
        onClose={() => {
          setOpen(false)
          setConfirmReset(false)
        }}
        eyebrow="sesión · 18 minutos · tiempo activo"
        title={done ? 'Dieciocho minutos bien empleados' : `Vas por el minuto ${Math.floor(elapsed / 60)}`}
      >
        <p className="modal-lead">
          {total === 0
            ? 'El reloj ha arrancado pero todavía no has medido nada. Abre Pulso, Voz o Jardín: cada gesto cuenta aquí.'
            : 'Esto es lo que has hecho en esta sesión. No sale de tu navegador.'}
        </p>

        <dl className="session-stats mono">
          <div>
            <dt>pulso</dt>
            <dd>
              {session.counts.pulso} <small>mediciones</small>
            </dd>
          </div>
          <div>
            <dt>voz</dt>
            <dd>
              {session.counts.voz} <small>perfiles</small>
            </dd>
          </div>
          <div>
            <dt>jardín</dt>
            <dd>
              {session.counts.jardin} <small>días en esta sesión</small>
            </dd>
          </div>
          <div>
            <dt>tiempo activo</dt>
            <dd>
              {elapsedLabel} <small>de 18:00</small>
            </dd>
          </div>
        </dl>

        <div className="session-bar" aria-hidden="true">
          <i style={{ width: `${progress * 100}%` }} />
        </div>

        <ol className="session-milestones mono">
          {MILESTONES.map((m) => (
            <li key={m.at} className={elapsed >= m.at ? 'done' : ''}>
              <span>{String(m.at / 60).padStart(2, '0')}′</span>
              <span>{m.text}</span>
            </li>
          ))}
        </ol>

        <div className="modal-actions">
          {confirmReset ? (
            <>
              <button
                className="btn btn-accent"
                onClick={() => {
                  resetSession()
                  setConfirmReset(false)
                  setOpen(false)
                }}
              >
                Sí, empezar de cero
              </button>
              <button className="btn ghost" onClick={() => setConfirmReset(false)}>
                Cancelar
              </button>
            </>
          ) : (
            <>
              <button className="btn" onClick={() => setConfirmReset(true)}>
                Reiniciar sesión
              </button>
              <button className="btn is-on" onClick={() => setOpen(false)}>
                Seguir
              </button>
            </>
          )}
        </div>
        <p className="modal-note">
          {confirmReset
            ? 'Reiniciar vacía el reloj y los contadores de esta sesión. Tus mediciones guardadas no se tocan.'
            : 'El cronómetro suma tiempo activo: si dejas la pestaña o pasan cinco minutos sin gestos, se detiene. Una sesión abandonada caduca a las 12 h.'}
        </p>
      </Modal>
    </>
  )
}
