import { useEffect } from 'react'
import { touch } from './store'

/*
 * Los gestos mantienen vivo el reloj de la sesión. Vive en un hook y no dentro
 * de `SessionTimer` para que no dependa de dónde se monte el cronómetro.
 * `touch()` hace commit inmediato y escritura acelerada, y no arranca nada:
 * si la sesión no ha empezado, o ha caducado, el gesto no la reabre.
 */

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'scroll'] as const

export function useSessionActivity() {
  useEffect(() => {
    const onActivity = () => touch()
    ACTIVITY_EVENTS.forEach((event) => window.addEventListener(event, onActivity, { passive: true }))
    return () => ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, onActivity))
  }, [])
}
