import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const KEY = '18m.session.v1'
const HOUR = 60 * 60 * 1000

async function freshStore() {
  vi.resetModules()
  return import('../../src/session/store')
}

describe('reloj de la sesión', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-27T10:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('suma tiempo activo mientras hay vida', async () => {
    const store = await freshStore()
    const t0 = Date.now()
    store.startSession(t0)
    store.heartbeat(t0 + 1000)
    expect(store.elapsedSeconds()).toBe(1)
    expect(store.getSession().startedAt).toBe(t0)
  })

  it('no regala minutos si la pestaña se queda abierta diez horas', async () => {
    const store = await freshStore()
    const t0 = Date.now()
    store.startSession(t0)
    store.heartbeat(t0 + 1000)
    store.heartbeat(t0 + 10 * HOUR)
    expect(store.elapsedSeconds()).toBeLessThanOrEqual(2)
    expect(store.isIdle(t0 + 10 * HOUR)).toBe(true)
  })

  it('reinicia una sesión abandonada hace 25 horas', async () => {
    const old = Date.now() - 25 * HOUR
    localStorage.setItem(
      KEY,
      JSON.stringify({
        startedAt: old,
        lastActivityAt: old,
        activeMs: 12 * 60 * 1000,
        counts: { pulso: 3, voz: 1, jardin: 2 },
        summaryShown: true,
      }),
    )
    const store = await freshStore()
    expect(store.getSession().startedAt).toBeNull()
    expect(store.getSession().counts.pulso).toBe(0)
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it('conserva una sesión reciente al recargar', async () => {
    const t0 = Date.now() - 3 * 60 * 1000
    localStorage.setItem(
      KEY,
      JSON.stringify({
        startedAt: t0,
        lastActivityAt: t0,
        activeMs: 2 * 60 * 1000,
        counts: { pulso: 2, voz: 0, jardin: 0 },
        summaryShown: false,
      }),
    )
    const store = await freshStore()
    expect(store.getSession().startedAt).toBe(t0)
    expect(store.getSession().counts.pulso).toBe(2)
    expect(store.elapsedSeconds()).toBe(120)
  })

  it('caduca también con la pestaña abierta, sin recargar', async () => {
    const store = await freshStore()
    const t0 = Date.now()
    store.startSession(t0)
    store.trackEvent('pulso', t0 + 1000)
    store.heartbeat(t0 + 13 * HOUR)
    expect(store.getSession().startedAt).toBeNull()
    expect(store.getSession().counts.pulso).toBe(0)
  })

  it('cuenta eventos y arranca la sesión en el primero', async () => {
    const store = await freshStore()
    expect(store.getSession().startedAt).toBeNull()
    store.trackEvent('voz', Date.now())
    expect(store.getSession().startedAt).not.toBeNull()
    expect(store.getSession().counts.voz).toBe(1)
  })

  it('resetSession deja el reloj a cero sin tocar nada más', async () => {
    const store = await freshStore()
    store.trackEvent('pulso', Date.now())
    store.heartbeat(Date.now() + 1000)
    store.resetSession()
    expect(store.elapsedSeconds()).toBe(0)
    expect(store.getSession().startedAt).toBeNull()
    expect(store.getSession().counts.pulso).toBe(0)
  })
})

describe('borrado único', () => {
  it('clearAllData elimina todas las claves 18m.* y respeta las ajenas', async () => {
    localStorage.setItem('18m.session.v1', '{}')
    localStorage.setItem('18m.pulso.v1', '[]')
    localStorage.setItem('18m.voz.v1', '[]')
    localStorage.setItem('18m.jardin.v1', '{}')
    sessionStorage.setItem('18m.privacy.v1', 'ok')
    localStorage.setItem('otra-app', 'sigue aquí')

    vi.resetModules()
    const { clearAllData } = await import('../../src/site')
    const removed = clearAllData()

    expect(removed.length).toBeGreaterThanOrEqual(5)
    for (const key of ['18m.session.v1', '18m.pulso.v1', '18m.voz.v1', '18m.jardin.v1']) {
      expect(localStorage.getItem(key)).toBeNull()
    }
    expect(sessionStorage.getItem('18m.privacy.v1')).toBeNull()
    expect(localStorage.getItem('otra-app')).toBe('sigue aquí')
    expect(Object.keys(localStorage).some((key) => key.startsWith('18m.'))).toBe(false)
  })
})
