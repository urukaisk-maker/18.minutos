/*
 * Service worker mínimo para que el capítulo se pueda leer y usar sin conexión
 * después de la primera visita.
 *
 * Estrategia:
 *  - Navegaciones: red primero, caché como respaldo (así una versión nueva
 *    aparece en cuanto hay conexión, y sin ella se sirve la última copia).
 *  - Resto de peticiones del mismo origen: caché primero, y se guarda lo que
 *    falte (JS y CSS con hash, imágenes).
 *
 * No hay analítica, ni terceros, ni colas de sincronización: nada sale del
 * navegador. Al cambiar VERSION se limpian las cachés antiguas.
 */

const VERSION = '18m-v6'
const SHELL = `${VERSION}-shell`
const RUNTIME = `${VERSION}-runtime`

const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/privacidad.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-maskable.png',
  '/apple-touch-icon.png',
  /* Tipografías auto-alojadas: sin ellas el capítulo se lee con la fuente del
     sistema, pero se ve distinto. 132 kB a cambio de que el offline sea fiel. */
  '/fonts/instrument-serif-latin-400-normal.woff2',
  '/fonts/instrument-serif-latin-400-italic.woff2',
  '/fonts/inter-latin-wght-normal.woff2',
  '/fonts/jetbrains-mono-latin-wght-normal.woff2',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  let url
  try {
    url = new URL(request.url)
  } catch {
    return
  }
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone()
          caches.open(SHELL).then((cache) => cache.put(request, copy)).catch(() => undefined)
          return response
        })
        .catch(() =>
          caches
            .match(request)
            .then((hit) => hit || caches.match('/index.html'))
            .then((hit) => hit || new Response('Sin conexión', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })),
        ),
    )
    return
  }

  event.respondWith(
    caches.match(request).then((hit) => {
      if (hit) return hit
      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone()
          caches.open(RUNTIME).then((cache) => cache.put(request, copy)).catch(() => undefined)
        }
        return response
      })
    }),
  )
})
