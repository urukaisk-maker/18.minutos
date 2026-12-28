import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { STICKY_GAP, applyStickyOffset, scrollOffsetFor, watchStickyOffset } from '../../src/ui/stickyOffset'

const withHeight = (height: number): HTMLElement => {
  const el = document.createElement('header')
  el.getBoundingClientRect = () =>
    ({ height, top: 0, bottom: height, left: 0, right: 0, width: 100, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
  return el
}

/** Raíz falsa que apunta cada escritura, para poder contar si se escribe de más. */
const trackingRoot = () => {
  const values: Record<string, string> = { scrollPaddingTop: '' }
  const writes: Array<[string, string]> = []

  const style = {
    get scrollPaddingTop() {
      return values.scrollPaddingTop
    },
    set scrollPaddingTop(next: string) {
      writes.push(['scrollPaddingTop', next])
      values.scrollPaddingTop = next
    },
    getPropertyValue: (key: string) => values[key] ?? '',
    setProperty: (key: string, value: string) => {
      writes.push([key, value])
      values[key] = value
    },
  }

  return { root: { style } as unknown as HTMLElement, writes, values }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('desplazamiento de la cabecera sticky', () => {
  it('suma un respiro al alto medido y redondea', () => {
    expect(scrollOffsetFor(94)).toBe(94 + STICKY_GAP)
    expect(scrollOffsetFor(97.6)).toBe(98 + STICKY_GAP)
  })

  it('cae al respaldo de 78px cuando no hay medida', () => {
    expect(scrollOffsetFor(0)).toBe(78)
    expect(scrollOffsetFor(Number.NaN)).toBe(78)
  })

  it('escribe scroll-padding-top y publica --sticky-h', () => {
    const { root, writes } = trackingRoot()
    expect(applyStickyOffset(withHeight(98), root)).toBe(98 + STICKY_GAP)
    expect(writes).toEqual([
      ['scrollPaddingTop', `${98 + STICKY_GAP}px`],
      ['--sticky-h', '98px'],
    ])
  })

  it('no reescribe estilos cuando la medida no ha cambiado', () => {
    const { root, writes } = trackingRoot()
    applyStickyOffset(withHeight(61), root)
    applyStickyOffset(withHeight(61), root)
    expect(writes).toHaveLength(2)
  })

  it('nunca escribe en la cabecera observada: un ResizeObserver no debe entrar en bucle', () => {
    const header = withHeight(65)
    applyStickyOffset(header, trackingRoot().root)
    expect(header.getAttribute('style')).toBeNull()
  })

  it('no publica --sticky-h si no hay cabecera (jsdom, primera pintura)', () => {
    const { root, values } = trackingRoot()
    expect(applyStickyOffset(null, root)).toBe(78)
    expect(values.scrollPaddingTop).toBe('78px')
    expect(values['--sticky-h']).toBeUndefined()
  })

  it('se recalcula al cambiar el tamaño y limpia al desmontar', () => {
    const { root, values } = trackingRoot()
    const header = withHeight(57)
    const cleanup = watchStickyOffset(header, root)
    expect(values.scrollPaddingTop).toBe(`${57 + STICKY_GAP}px`)

    header.getBoundingClientRect = () => ({ height: 98 }) as DOMRect
    window.dispatchEvent(new Event('resize'))
    expect(values.scrollPaddingTop).toBe(`${98 + STICKY_GAP}px`)
    expect(values['--sticky-h']).toBe('98px')

    cleanup()
    header.getBoundingClientRect = () => ({ height: 40 }) as DOMRect
    window.dispatchEvent(new Event('resize'))
    expect(values.scrollPaddingTop).toBe(`${98 + STICKY_GAP}px`)
  })
})

/*
 * Estos cinco ratchets leen styles.css como texto: fijan que estos patrones
 * concretos no vuelvan (nada de overflow-x: clip en html, objetivos táctiles,
 * dvh con respaldo vh, env(safe-area-*) y la geometría del destello). No son un
 * guard general de «el layout no se rompe»: una regla distinta que cause el
 * mismo síntoma —por ejemplo overflow-x: hidden en html— pasaría. Para eso está
 * la auditoría en Chromium de scripts/audit-layout.mjs.
 */
describe('decisiones de layout que no deben volver atrás', () => {
  const raw = readFileSync(join(process.cwd(), 'src/styles.css'), 'utf8')
  const css = raw.replace(/\/\*[\s\S]*?\*\//g, '')

  it('no encierra el scroll horizontal con overflow-x: clip en html (rompe la cabecera sticky)', () => {
    expect(css).not.toMatch(/html\s*{[^}]*overflow-x:\s*clip/)
  })

  it('mantiene los objetivos táctiles y el modal con dvh', () => {
    expect(css).toContain('@media (pointer: coarse)')
    expect(css).toMatch(/\.btn,\s*\n\s*a\.btn { min-height: 44px; }/)
    expect(css).toContain('max-height: min(82dvh, 720px)')
    // El respaldo en vh tiene que seguir antes del dvh, o los navegadores sin
    // soporte se quedan sin altura máxima.
    expect(css).toContain('max-height: min(82vh, 720px);\n  max-height: min(82dvh, 720px);')
  })

  it('respeta notch y barra inferior con env(safe-area-inset-*)', () => {
    expect(css).toContain('env(safe-area-inset-left)')
    expect(css).toContain('env(safe-area-inset-bottom)')
  })

  it('el aviso de sesión cuelga de la altura real de la cabecera', () => {
    expect(css).toContain('.session-notice { left: 12px; right: 12px; top: calc(var(--sticky-h, 56px) + 10px);')
    expect(css).not.toMatch(/\.session-notice[^}]*top:\s*64px/)
  })

  it('el destello del hero no se sale por la derecha', () => {
    const glow = css.match(/\.hero-glow\s*{[^}]+}/)?.[0] ?? ''
    expect(glow).toContain('inset: -10% 0 auto auto')
    expect(glow).not.toMatch(/inset:\s*-?[\d.]+%\s+-[\d.]+%/)
  })
})
