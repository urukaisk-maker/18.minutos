import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Las tipografías se sirven desde el propio dominio. Este test cierra la puerta
 * a que vuelvan las peticiones a Google Fonts por la puerta de atrás: un <link>
 * olvidado en un HTML o una CSP que las siga permitiendo.
 */
const read = (rel: string) => readFileSync(join(process.cwd(), rel), 'utf8')
const FONT_DIR = 'public/fonts'
const css = read('src/styles.css')
const faces = css.match(/@font-face\s*{[^}]+}/g) ?? []

describe('tipografías auto-alojadas', () => {
  it('ningún HTML ni componente pide fuentes a terceros', () => {
    for (const file of ['index.html', 'privacidad.html', 'src/ui/Privacy.tsx']) {
      const text = read(file)
      expect(text, `${file} menciona Google Fonts`).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com/)
    }
  })

  it('la CSP no permite orígenes de fuentes externos', () => {
    const vercel = read('vercel.json')
    expect(vercel).toContain("font-src 'self'")
    expect(vercel).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com/)
    expect(vercel).toMatch(/style-src 'self' 'unsafe-inline';/)
  })

  it('cada @font-face apunta a un archivo que existe y no bloquea el render', () => {
    expect(faces.length).toBe(4)
    for (const face of faces) {
      expect(face).toContain('font-display: swap')
      const url = face.match(/url\('\/fonts\/([^']+)'\)/)
      expect(url, `sin url local en ${face.slice(0, 40)}`).toBeTruthy()
      expect(existsSync(join(process.cwd(), FONT_DIR, url![1])), `falta ${url![1]}`).toBe(true)
    }
  })

  it('no sobran ni faltan woff2 en public/fonts', () => {
    const onDisk = readdirSync(join(process.cwd(), FONT_DIR))
      .filter((f) => f.endsWith('.woff2'))
      .sort()
    const referenced = faces
      .map((face) => face.match(/url\('\/fonts\/([^']+)'\)/)?.[1] ?? '')
      .filter(Boolean)
      .sort()
    expect(onDisk).toEqual(referenced)
  })

  it('el titular se precarga y la licencia OFL viaja con los archivos', () => {
    const html = read('index.html')
    const preloads = Array.from(html.matchAll(/rel="preload"[\s\S]{0,160}?href="([^"]+)"/g)).map((m) => m[1])
    expect(preloads.length).toBeGreaterThanOrEqual(2)
    for (const href of preloads) {
      expect(href.startsWith('/fonts/')).toBe(true)
      expect(existsSync(join(process.cwd(), 'public', href)), `falta ${href}`).toBe(true)
    }

    const ofl = read('public/fonts/OFL.txt')
    for (const family of ['Instrument Serif', 'Inter', 'JetBrains Mono']) expect(ofl).toContain(family)
    expect(ofl).toContain('SIL Open Font License')
  })
})
