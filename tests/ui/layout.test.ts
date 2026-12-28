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

afterEach(() => {
  document.documentElement.removeAttribute('style')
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
    const root = document.documentElement
    expect(applyStickyOffset(withHeight(98), root)).toBe(98 + STICKY_GAP)
    expect(root.style.scrollPaddingTop).toBe(`${98 + STICKY_GAP}px`)
    expect(root.style.getPropertyValue('--sticky-h')).toBe('98px')
  })

  it('no publica --sticky-h si no hay cabecera (jsdom, primera pintura)', () => {
    const root = document.documentElement
    expect(applyStickyOffset(null, root)).toBe(78)
    expect(root.style.scrollPaddingTop).toBe('78px')
    expect(root.style.getPropertyValue('--sticky-h')).toBe('')
  })

  it('se recalcula al cambiar el tamaño y limpia al desmontar', () => {
    const root = document.documentElement
    const header = withHeight(57)
    const cleanup = watchStickyOffset(header, root)
    expect(root.style.scrollPaddingTop).toBe(`${57 + STICKY_GAP}px`)

    header.getBoundingClientRect = () => ({ height: 98 }) as DOMRect
    window.dispatchEvent(new Event('resize'))
    expect(root.style.scrollPaddingTop).toBe(`${98 + STICKY_GAP}px`)

    cleanup()
    header.getBoundingClientRect = () => ({ height: 40 }) as DOMRect
    window.dispatchEvent(new Event('resize'))
    expect(root.style.scrollPaddingTop).toBe(`${98 + STICKY_GAP}px`)
  })
})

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
  })

  it('respeta notch y barra inferior con env(safe-area-inset-*)', () => {
    expect(css).toContain('env(safe-area-inset-left)')
    expect(css).toContain('env(safe-area-inset-bottom)')
  })

  it('el destello del hero no se sale por la derecha', () => {
    const glow = css.match(/\.hero-glow\s*{[^}]+}/)?.[0] ?? ''
    expect(glow).toContain('inset: -10% 0 auto auto')
    expect(glow).not.toMatch(/inset:\s*-?[\d.]+%\s+-[\d.]+%/)
  })
})
