/** Identidad y datos del proyecto en un solo sitio. */

export const SITE = {
  chapter: '03',
  chapterTitle: 'Híbridos bio-digitales',
  brand: '18.minutos',
  url: 'https://18minutos.urukais.com',
  year: 2026,
  author: {
    displayName: 'Urukais Klick',
    name: 'Manuel Casimiro Carrasco',
    role: 'Desarrollador web',
    city: 'Reus',
    region: 'Baix Camp, Tarragona',
    country: 'ES',
    site: 'https://urukais.com',
    github: 'https://github.com/urukaisk-maker',
  },
  licenses: {
    code: 'MIT',
    content: 'CC BY-NC-SA 4.0',
    contentUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es',
  },
} as const

export const STORAGE_KEYS = {
  session: '18m.session.v1',
  pulso: '18m.pulso.v1',
  voz: '18m.voz.v1',
  garden: '18m.jardin.v1',
  privacy: '18m.privacy.v1',
  promo: '18m.promo.v1',
} as const

export const STORAGE_PREFIX = '18m.'

/**
 * Único punto de borrado: elimina todo lo que la página guarda (claves
 * `18m.*` en localStorage y sessionStorage). La barra de privacidad y cualquier
 * botón de «borrar todo» deben pasar por aquí para no desincronizarse.
 */
export function clearAllData(): string[] {
  const removed: string[] = []
  for (const store of [localStorage, sessionStorage]) {
    try {
      for (let i = store.length - 1; i >= 0; i--) {
        const key = store.key(i)
        if (key && key.startsWith(STORAGE_PREFIX)) {
          store.removeItem(key)
          removed.push(key)
        }
      }
    } catch {
      /* almacenamiento bloqueado: nada que borrar */
    }
  }
  return removed
}

export const PRIVACY_VERSION = '2026-12'

export const COVERS = {
  pulso: {
    src: '/img/cover-pulso.jpg',
    alt: 'Macro de un dedo iluminado en rojo sobre la lente de una cámara, con una onda de pulso flotando en la oscuridad.',
    caption: 'fotopletismografía de cámara',
  },
  voz: {
    src: '/img/cover-voz.jpg',
    alt: 'Cintas azules y violetas de una huella de voz suspendidas en un vacío casi negro.',
    caption: 'huella de voz · 70–350 hz',
  },
  jardin: {
    src: '/img/cover-jardin.jpg',
    alt: 'Lechuga joven con las raíces suspendidas en agua, iluminada por luz verde lima desde el canal.',
    caption: 'raíces en solución nutritiva',
  },
} as const
