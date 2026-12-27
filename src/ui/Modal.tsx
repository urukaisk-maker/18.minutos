import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  eyebrow?: string
  children: ReactNode
  /** Cierra el diálogo al hacer scroll. Nunca para el consentimiento. */
  dismissOnScroll?: boolean
}

/**
 * Diálogo accesible: Escape, foco atrapado, foco devuelto al origen.
 * Con `dismissOnScroll` no bloqueamos el scroll del documento, porque
 * precisamente el gesto de leer hacia abajo es el que lo cierra.
 */
export default function Modal({ open, onClose, title, eyebrow, children, dismissOnScroll = false }: Props) {
  const panelRef = useRef<HTMLDivElement | null>(null)
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const restoreRef = useRef<HTMLElement | null>(null)
  const scrollStart = useRef(0)

  useEffect(() => {
    if (!open) return
    restoreRef.current = document.activeElement as HTMLElement | null
    scrollStart.current = window.scrollY
    closeRef.current?.focus()

    const previousOverflow = document.body.style.overflow
    if (!dismissOnScroll) document.body.style.overflow = 'hidden'

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key !== 'Tab' || !panelRef.current) return
      const focusables = panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
      )
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    const onScroll = () => {
      if (!dismissOnScroll) return
      if (Math.abs(window.scrollY - scrollStart.current) > 44) onClose()
    }

    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll)
      document.body.style.overflow = previousOverflow
      const target = restoreRef.current
      if (target && typeof target.focus === 'function') target.focus({ preventScroll: true })
    }
  }, [open, onClose, dismissOnScroll])

  if (!open) return null

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" ref={panelRef}>
        <button className="modal-close" onClick={onClose} aria-label="Cerrar" ref={closeRef}>
          ×
        </button>
        {eyebrow && <p className="mono tiny modal-eyebrow">{eyebrow}</p>}
        <h2 className="modal-title" id="modal-title">
          {title}
        </h2>
        <div className="modal-body">{children}</div>
        {dismissOnScroll && <p className="modal-hint mono tiny">Este aviso se cierra al hacer scroll.</p>}
      </div>
    </div>,
    document.body,
  )
}
