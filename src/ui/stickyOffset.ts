/**
 * La cabecera es sticky y su altura depende del ancho: en tablet y en móvil
 * apaisado el nav se parte en dos filas y pasa de 57 a 98 px. `scroll-padding-top`
 * tiene que seguirla o los saltos a #pulso, #glosario… dejan el destino debajo de
 * la barra. El CSS deja 78px como respaldo; esto mide y ajusta.
 */

export const STICKY_GAP = 12
const FALLBACK = 78

/** Desplazamiento a usar: alto de la cabecera + un respiro. 78px si no hay medida. */
export function scrollOffsetFor(headerHeight: number, gap = STICKY_GAP): number {
  if (!Number.isFinite(headerHeight) || headerHeight <= 0) return FALLBACK
  return Math.round(headerHeight) + gap
}

/**
 * Escribe `scroll-padding-top` en la raíz y publica `--sticky-h` para el CSS
 * (el aviso de sesión se cuelga de ahí). Devuelve el valor aplicado.
 */
export function applyStickyOffset(header: HTMLElement | null, root: HTMLElement): number {
  const height = header ? header.getBoundingClientRect().height : 0
  const offset = scrollOffsetFor(height)
  root.style.scrollPaddingTop = `${offset}px`
  if (height > 0) root.style.setProperty('--sticky-h', `${Math.round(height)}px`)
  return offset
}

/**
 * Aplica el desplazamiento ahora y lo mantiene al día: ResizeObserver sobre la
 * cabecera (cambia de alto al reflowar el nav) y resize como red de seguridad.
 * Devuelve la función de limpieza.
 */
export function watchStickyOffset(
  header: HTMLElement | null,
  root: HTMLElement = document.documentElement,
): () => void {
  const update = () => {
    applyStickyOffset(header, root)
  }

  update()

  if (typeof ResizeObserver === 'undefined') {
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }

  const observer = new ResizeObserver(update)
  if (header) observer.observe(header)
  window.addEventListener('resize', update)

  return () => {
    observer.disconnect()
    window.removeEventListener('resize', update)
  }
}
