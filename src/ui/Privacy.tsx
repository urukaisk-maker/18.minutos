import { useState } from 'react'
import { SITE, STORAGE_KEYS, clearAllData } from '../site'
import Modal from './Modal'

export function PrivacyBar({ onDetails, onAccept }: { onDetails: () => void; onAccept: () => void }) {
  return (
    <aside className="privacy-bar" role="region" aria-label="Aviso de privacidad">
      <div className="privacy-bar-text">
        <p>
          <strong>Sin cookies.</strong> El diario del jardín y tus preferencias se guardan solo en este navegador.
          La cámara y el micrófono se procesan aquí: ni el vídeo ni el audio se envían a ningún servidor.
        </p>
      </div>
      <div className="privacy-bar-actions">
        <button className="btn small ghost" onClick={onDetails}>
          Qué datos toco
        </button>
        <button className="btn small is-on" onClick={onAccept}>
          Entendido
        </button>
      </div>
    </aside>
  )
}

export function PrivacyDialog({ onClose }: { onClose: () => void }) {
  const [cleared, setCleared] = useState(false)

  const clearAll = () => {
    clearAllData()
    setCleared(true)
    window.setTimeout(() => window.location.reload(), 1100)
  }

  return (
    <Modal open onClose={onClose} title="Qué hago con tus datos" eyebrow="privacidad · sin cookies · sin cuentas">
      <p className="modal-lead">
        Esta página no usa cookies, ni analítica, ni publicidad, ni formularios. No hay servidor propio: es un sitio
        estático. Todo lo que se mide, se mide en tu navegador.
      </p>

      <h3 className="modal-h3">Cámara y micrófono</h3>
      <ul className="modal-list">
        <li>Se activan solo si pulsas el botón y concedes el permiso del navegador.</li>
        <li>El vídeo se reduce a 64×48 píxeles para leer el pulso y el audio se analiza en memoria para medir tu tono.</li>
        <li>No se graba ni se sube nada. Al cerrar o detener, las pistas se apagan.</li>
      </ul>

      <h3 className="modal-h3">Lo que queda en tu navegador</h3>
      <dl className="modal-storage mono">
        <div>
          <dt>{STORAGE_KEYS.garden}</dt>
          <dd>estado y diario del Jardín · localStorage</dd>
        </div>
        <div>
          <dt>{STORAGE_KEYS.privacy}</dt>
          <dd>que ya leíste este aviso · localStorage</dd>
        </div>
        <div>
          <dt>{STORAGE_KEYS.promo}</dt>
          <dd>que ya viste la tarjeta del autor · sessionStorage</dd>
        </div>
        <div>
          <dt>{STORAGE_KEYS.session}</dt>
          <dd>reloj y contadores de la sesión de 18 minutos · caduca a las 12 h</dd>
        </div>
        <div>
          <dt>{STORAGE_KEYS.pulso}</dt>
          <dd>tus 10 últimas mediciones de pulso · localStorage</dd>
        </div>
        <div>
          <dt>{STORAGE_KEYS.voz}</dt>
          <dd>tus 10 últimos perfiles de voz (solo estadísticas) · localStorage</dd>
        </div>
      </dl>
      <p className="modal-note">
        Base jurídica: interés técnico necesario para que las demos funcionen y consentimiento para recordar tu
        decisión. Puedes borrarlo cuando quieras, sin dar explicaciones.
      </p>

      <h3 className="modal-h3">Terceros que sí aparecen</h3>
      <ul className="modal-list">
        <li>
          <strong>Vercel</strong> aloja el sitio y registra peticiones en sus logs (dirección IP), como cualquier
          servidor web.
        </li>
        <li>
          <strong>Tipografías</strong> auto-alojadas en <code>/fonts</code>: el navegador las pide a este mismo
          dominio, así que Google ya no ve tu IP. Son Instrument Serif, Inter y JetBrains Mono (OFL 1.1).
        </li>
      </ul>

      <div className="modal-actions">
        <button className="btn" onClick={clearAll} disabled={cleared}>
          {cleared ? 'Borrado · recargando…' : 'Borrar mis datos locales'}
        </button>
        <a className="btn ghost" href="/privacidad.html" target="_blank" rel="noopener noreferrer">
          Aviso legal completo ↗
        </a>
        <button className="btn is-on" onClick={onClose}>
          Cerrar
        </button>
      </div>
      <p className="modal-note">
        Responsable: {SITE.author.name} ({SITE.author.displayName}), {SITE.author.city}. Más detalle en el{' '}
        <a href="/privacidad.html">aviso legal y de privacidad</a>.
      </p>
    </Modal>
  )
}
