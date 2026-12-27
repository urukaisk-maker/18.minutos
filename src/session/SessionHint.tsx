import { useSyncExternalStore } from 'react'
import { dismissHint, isHintDismissed, subscribeHint } from './hint'
import { getSession, startSession, subscribeSession } from './store'

/**
 * Aviso contextual: hay una medición en marcha, pero no hay sesión abierta.
 * No arranca nada por su cuenta — solo informa y ofrece el botón. Si arrancara
 * la sesión al detectar la medición, volveríamos al arranque implícito.
 */
export default function SessionHint({ active }: { active: boolean }) {
  const session = useSyncExternalStore(subscribeSession, getSession, getSession)
  const dismissed = useSyncExternalStore(subscribeHint, isHintDismissed, isHintDismissed)

  if (!active || session.startedAt !== null || dismissed) return null

  return (
    <aside className="session-hint" role="status">
      <p>
        <strong>Esta medición no está en ninguna sesión.</strong> Si quieres que cuente en el cronómetro de 18
        minutos, ábrela: lo medido hasta ahora no se recupera.
      </p>
      <div className="session-hint-actions">
        <button className="btn tiny-btn is-on" onClick={() => startSession()}>
          Empezar sesión
        </button>
        <button className="btn tiny-btn ghost" onClick={dismissHint} aria-label="Descartar aviso">
          ×
        </button>
      </div>
    </aside>
  )
}
