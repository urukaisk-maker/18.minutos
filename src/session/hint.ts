/**
 * Estado del aviso «esta medición no está en ninguna sesión».
 *
 * Vive en memoria a propósito: al recargar la página vuelve a aparecer, pero
 * mientras navegas y descartas el aviso una vez, no se repite en cada demo.
 */

let dismissed = false
const listeners = new Set<() => void>()

export function isHintDismissed(): boolean {
  return dismissed
}

export function dismissHint() {
  if (dismissed) return
  dismissed = true
  listeners.forEach((listener) => listener())
}

export function subscribeHint(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Solo para tests: simula una recarga. */
export function resetHintForTests() {
  dismissed = false
  listeners.forEach((listener) => listener())
}
