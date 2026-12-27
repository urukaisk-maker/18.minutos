import { useEffect, useState, useSyncExternalStore } from 'react'
import Modal from '../ui/Modal'
import {
  SESSION_SECONDS,
  elapsedSeconds,
  getSession,
  markSummaryShown,
  resetSession,
  startSession,
  subscribeSession,
} from './store'

const MILESTONES = [
  { at: 4 * 60, text: 'Cuatro minutos: la señal ya debería estar limpia. Mira la calidad, no el número.' },
  { at: 12 * 60, text: 'Doce minutos: con HRV y respiración puedes distinguir calma de activación.' },
  { at: 18 * 60, text: 'Dieciocho minutos: sesión completa. Esto es todo lo que da de sí un capítulo.' },
]

export default function SessionTimer() {
  const session = useSyncExternalStore(subscribeSession, getSession, getSession)
  const [now, setNow] = useState(() => Date.now())
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const elapsed = Math.min(SESSION_SECONDS, elapsedSeconds(now))
  const remaining = SESSION_SECONDS - elapsed
  const progress = elapsed / SESSION_SECONDS
  const started = session.startedAt !== null
  const done = started && remaining === 0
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

  return (
    <>
      <button
        type="button"
        className={`session-timer ${started ? 'is-running' : ''} ${done ? 'is-done' : ''}`}
        onClick={() => (started ? setOpen(true) : startSession())}
        aria-label={started ? `Sesión de 18 minutos, quedan ${mm} minutos ${ss} segundos. Abrir resumen.` : 'Empezar la sesión de 18 minutos'}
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
        <span className="session-text">
          <span className="mono session-time">{started ? `${mm}:${ss}` : '18:00'}</span>
          <span className="mono session-label">{started ? (done ? 'hecho' : 'quedan') : 'empezar'}</span>
        </span>
      </button>

      <span className="sr-only" aria-live="polite">
        {milestone ? milestone.text : ''}
      </span>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        eyebrow="sesión · 18 minutos · local"
        title={done ? 'Dieciocho minutos bien empleados' : `Vas por el minuto ${Math.floor(elapsed / 60)}`}
      >
        <p className="modal-lead">
          {total === 0
            ? 'El reloj ha arrancado pero todavía no has medido nada. Abre Pulso, Voz o Jardín: cada gesto cuenta aquí.'
            : 'Esto es lo que has hecho desde que empezó la sesión. No sale de tu navegador.'}
        </p>

        <dl className="session-stats mono">
          <div>
            <dt>pulso</dt>
            <dd>{session.counts.pulso} <small>mediciones</small></dd>
          </div>
          <div>
            <dt>voz</dt>
            <dd>{session.counts.voz} <small>perfiles</small></dd>
          </div>
          <div>
            <dt>jardín</dt>
            <dd>{session.counts.jardin} <small>días</small></dd>
          </div>
          <div>
            <dt>tiempo</dt>
            <dd>{elapsedLabel} <small>de 18:00</small></dd>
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
          <button
            className="btn"
            onClick={() => {
              resetSession()
              setOpen(false)
            }}
          >
            Reiniciar sesión
          </button>
          <button className="btn is-on" onClick={() => setOpen(false)}>
            Seguir
          </button>
        </div>
        <p className="modal-note">
          El cronómetro arranca con tu primer gesto en cualquier demo y vive en tu navegador, como el resto del
          capítulo.
        </p>
      </Modal>
    </>
  )
}
