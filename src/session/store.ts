/** Estado de la sesión de 18 minutos, compartido por toda la página. */

export type SessionKind = 'pulso' | 'voz' | 'jardin'

export type SessionState = {
  startedAt: number | null
  counts: Record<SessionKind, number>
  summaryShown: boolean
}

const KEY = '18m.session.v1'

const EMPTY: SessionState = {
  startedAt: null,
  counts: { pulso: 0, voz: 0, jardin: 0 },
  summaryShown: false,
}

function load(): SessionState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return EMPTY
    const parsed = JSON.parse(raw) as Partial<SessionState>
    return {
      startedAt: typeof parsed.startedAt === 'number' ? parsed.startedAt : null,
      counts: { ...EMPTY.counts, ...(parsed.counts ?? {}) },
      summaryShown: Boolean(parsed.summaryShown),
    }
  } catch {
    return EMPTY
  }
}

let state: SessionState = load()
const listeners = new Set<() => void>()

function commit(next: SessionState) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* almacenamiento bloqueado */
  }
  listeners.forEach((l) => l())
}

export function getSession(): SessionState {
  return state
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function startSession() {
  if (state.startedAt !== null) return
  commit({ ...state, startedAt: Date.now() })
}

export function trackEvent(kind: SessionKind) {
  startSession()
  commit({
    ...state,
    counts: { ...state.counts, [kind]: state.counts[kind] + 1 },
  })
}

export function markSummaryShown() {
  if (state.summaryShown) return
  commit({ ...state, summaryShown: true })
}

export function resetSession() {
  commit({ ...EMPTY })
}

export const SESSION_SECONDS = 18 * 60

export function elapsedSeconds(now = Date.now()): number {
  if (state.startedAt === null) return 0
  return Math.max(0, Math.floor((now - state.startedAt) / 1000))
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
