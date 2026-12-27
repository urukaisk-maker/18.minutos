/**
 * Estado de la sesión de 18 minutos, compartido por toda la página.
 *
 * Decisiones que importan:
 *  - El reloj cuenta **tiempo activo**, no tiempo de reloj: solo suma mientras la
 *    pestaña está visible y hay gestos recientes. Dejar la pestaña abierta toda la
 *    noche no regala minutos.
 *  - Una sesión sin actividad durante `EXPIRE_MS` se reinicia al volver: el lunes
 *    por la mañana no heredas los 12 minutos del viernes.
 *  - El estado se escribe en localStorage con un pequeño acelerador para no
 *    castigar el disco en cada latido.
 */

import { STORAGE_KEYS } from '../site'

export type SessionKind = 'pulso' | 'voz' | 'jardin'

export type SessionState = {
  startedAt: number | null
  lastActivityAt: number
  activeMs: number
  counts: Record<SessionKind, number>
  summaryShown: boolean
}

export const SESSION_SECONDS = 18 * 60
export const SESSION_KEY = STORAGE_KEYS.session
/** Sin gestos durante este tiempo, el reloj deja de contar (se muestra «en pausa»). */
export const IDLE_MS = 5 * 60 * 1000
/** Una sesión abandonada más de esto se reinicia al volver. */
export const EXPIRE_MS = 12 * 60 * 60 * 1000
const WRITE_EVERY_MS = 4000
const TOUCH_EVERY_MS = 500

function empty(): SessionState {
  return {
    startedAt: null,
    lastActivityAt: 0,
    activeMs: 0,
    counts: { pulso: 0, voz: 0, jardin: 0 },
    summaryShown: false,
  }
}

function load(now = Date.now()): SessionState {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return empty()
    const parsed = JSON.parse(raw) as Partial<SessionState>
    const startedAt = typeof parsed.startedAt === 'number' ? parsed.startedAt : null
    if (startedAt === null) return empty()
    const lastActivityAt = typeof parsed.lastActivityAt === 'number' ? parsed.lastActivityAt : startedAt
    if (now - lastActivityAt > EXPIRE_MS) {
      localStorage.removeItem(SESSION_KEY)
      return empty()
    }
    return {
      startedAt,
      lastActivityAt,
      activeMs: typeof parsed.activeMs === 'number' ? Math.max(0, parsed.activeMs) : 0,
      counts: { ...empty().counts, ...(parsed.counts ?? {}) },
      summaryShown: Boolean(parsed.summaryShown),
    }
  } catch {
    return empty()
  }
}

let state: SessionState = load()
let lastTick = Date.now()
let lastWrite = 0
let lastTouch = 0
const listeners = new Set<() => void>()

function write(force: boolean) {
  const now = Date.now()
  if (!force && now - lastWrite < WRITE_EVERY_MS) return
  lastWrite = now
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(state))
  } catch {
    /* almacenamiento bloqueado o lleno */
  }
}

function commit(next: SessionState, force = false) {
  state = next
  write(force)
  listeners.forEach((listener) => listener())
}

export function getSession(): SessionState {
  return state
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function startSession(now = Date.now()) {
  lastTick = now
  lastTouch = now
  if (state.startedAt === null) {
    const fresh = empty()
    commit({ ...fresh, startedAt: now, lastActivityAt: now }, true)
    return
  }
  touch(now)
}

/** Marca actividad sin arrancar la sesión: es lo que mantiene vivo el reloj. */
export function touch(now = Date.now()) {
  if (state.startedAt === null) return
  if (now - lastTouch < TOUCH_EVERY_MS) return
  lastTouch = now
  commit({ ...state, lastActivityAt: now })
}

/** Un latido por segundo: suma tiempo activo o deja el reloj quieto. */
export function heartbeat(now = Date.now()) {
  if (now < lastTick) lastTick = now
  const delta = Math.max(0, Math.min(now - lastTick, 5000))
  lastTick = now
  if (state.startedAt === null) return

  if (now - state.lastActivityAt > EXPIRE_MS) {
    lastTouch = now
    commit(empty(), true)
    return
  }

  const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden'
  const idle = now - state.lastActivityAt > IDLE_MS
  const done = state.activeMs >= SESSION_SECONDS * 1000
  if (hidden || idle || done || delta === 0) return

  commit({
    ...state,
    activeMs: Math.min(SESSION_SECONDS * 1000, state.activeMs + delta),
  })
}

export function trackEvent(kind: SessionKind, now = Date.now()) {
  if (state.startedAt === null) startSession(now)
  else touch(now)
  commit(
    {
      ...state,
      lastActivityAt: now,
      counts: { ...state.counts, [kind]: state.counts[kind] + 1 },
    },
    true,
  )
}

export function markSummaryShown() {
  if (state.summaryShown) return
  commit({ ...state, summaryShown: true }, true)
}

export function resetSession() {
  lastTick = Date.now()
  lastTouch = 0
  commit(empty(), true)
}

export function elapsedSeconds(): number {
  if (state.startedAt === null) return 0
  return Math.min(SESSION_SECONDS, Math.floor(state.activeMs / 1000))
}

export function isIdle(now = Date.now()): boolean {
  return state.startedAt !== null && now - state.lastActivityAt > IDLE_MS
}

/* ---------- almacenamiento genérico para historiales ---------- */

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function saveJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* sin espacio o bloqueado */
  }
}
