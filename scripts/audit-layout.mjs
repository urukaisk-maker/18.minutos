#!/usr/bin/env node
/**
 * Auditoría de layout en un navegador de verdad.
 *
 * Las pruebas de `tests/ui` corren en jsdom: comprueban comportamiento, no
 * maquetación. Esto mide lo que solo se ve con píxeles: si hay scroll
 * horizontal, si la cabecera sticky cabe en una fila, si el salto a un ancla
 * deja el destino debajo de la barra, si los objetivos táctiles son pulsables y
 * si el modal entra en pantalla.
 *
 * Uso (las dependencias NO están en package.json a propósito: son 110 MB que
 * solo hacen falta para esta pasada):
 *
 *   npm run build && npm run preview
 *   npm i --no-save puppeteer-core
 *   node scripts/audit-layout.mjs http://localhost:4173
 *
 * Usa el Chrome que ya tengas (CHROME_PATH o las rutas habituales de macOS,
 * Linux y Windows). Si no hay ninguno —contenedores—, cae a @sparticuz/chromium,
 * que hay que instalar aparte y, en Linux mínimo, acompañar de sus librerías:
 *
 *   npm i --no-save @sparticuz/chromium
 *   export LD_LIBRARY_PATH=/tmp/al2023/lib:$LD_LIBRARY_PATH   # ver README
 *
 * Sale con código 1 si algo falla, así que sirve en una pasada manual o en un
 * workflow opt-in. En CI normal no se ejecuta.
 */
import { existsSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const BASE = process.argv[2] ?? 'http://localhost:4173'
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

/**
 * Suelo de objetivo táctil para la auditoría: 36 px.
 *
 * No es un número al azar: WCAG 2.2 AA (criterio 2.5.8) pide 24×24 px, y 44×44
 * es Apple HIG / WCAG 2.5.5 (AAA). En este diseño los controles principales
 * están a 40–44 (ver `@media (pointer: coarse)` en styles.css) y el único grupo
 * por debajo es el segmentado ×1 ×2 ×4, a 36, porque a 44 no cabe en 320 px sin
 * scroll horizontal. 36 es el mínimo que mantiene el layout intacto; si alguien
 * lo sube a 44, este script fallará en 320 y 360 y evitará que el diseño se
 * rompa sin darse cuenta.
 */
const MIN_TAP = 36

const VIEWPORTS = [
  [320, 568, true],
  [360, 740, true],
  [390, 844, true],
  [414, 896, true],
  [600, 960, true],
  [768, 1024, true],
  [834, 1112, true],
  [1024, 768, false],
  [1280, 800, false],
  [1440, 900, false],
  [1920, 1080, false],
  [2560, 1440, false],
  [844, 390, true],
]

const failures = []

const probe = async (page) =>
  page.evaluate(async (minTap) => {
    const vw = window.innerWidth

    window.scrollTo(9999, 0)
    await new Promise((r) => setTimeout(r, 120))
    const sideScroll = Math.round(window.scrollX)
    window.scrollTo(0, 0)

    const header = document.querySelector('.topbar')
    const headerH = Math.round(header.getBoundingClientRect().height)
    const scrollPadding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)

    window.scrollTo(0, 2400)
    await new Promise((r) => setTimeout(r, 160))
    const stickyTop = Math.round(header.getBoundingClientRect().top)
    window.scrollTo(0, 0)

    location.hash = ''
    await new Promise((r) => setTimeout(r, 40))
    location.hash = '#voz'
    await new Promise((r) => setTimeout(r, 220))
    const anchorTop = Math.round(document.getElementById('voz').getBoundingClientRect().top)

    const smallTargets = [...document.querySelectorAll('button, a.btn, summary')]
      .filter((el) => {
        const st = getComputedStyle(el)
        if (st.display === 'none' || st.visibility === 'hidden') return false
        const b = el.getBoundingClientRect()
        return b.height > 0 && b.height < minTap
      })
      .map((el) => `${(el.textContent || '').trim().slice(0, 16)} ${Math.round(el.getBoundingClientRect().height)}px`)

    return {
      sideScroll,
      scrollWidth: document.documentElement.scrollWidth,
      vw,
      headerH,
      scrollPadding,
      stickyTop,
      anchorTop,
      smallTargets: smallTargets.slice(0, 4),
    }
  }, MIN_TAP)

const check = (label, ok, detail) => {
  if (!ok) failures.push(`${label} · ${detail}`)
}

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean)

const systemChrome = CHROME_CANDIDATES.find((path) => existsSync(path))

let executablePath = systemChrome
let args = ['--no-sandbox', '--disable-dev-shm-usage']

if (!executablePath) {
  // Contenedores sin Chrome: @sparticuz/chromium trae su propio binario.
  const { default: chromium } = await import('@sparticuz/chromium')
  executablePath = await chromium.executablePath()
  args = [...chromium.args, ...args]
  if (!process.env.LD_LIBRARY_PATH?.includes('al2023')) {
    console.warn('Aviso: sin Chrome del sistema. Si el binario no arranca por libnss3, ver README (LD_LIBRARY_PATH).')
  }
}

const browser = await puppeteer.launch({ args, executablePath, headless: true })

const page = await browser.newPage()
for (const [width, height, mobile] of VIEWPORTS) {
  await page.setUserAgent(mobile ? IPHONE : MAC)
  await page.setViewport({ width, height, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile })
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await page.goto(BASE, { waitUntil: 'networkidle2', timeout: 60000 })
  await page.evaluate(() => document.fonts.ready)

  const r = await probe(page)
  const tag = `${width}x${height}`

  check('scroll horizontal', r.sideScroll === 0, `${tag}: scrollX ${r.sideScroll}`)
  check('ancho del documento', r.scrollWidth <= r.vw, `${tag}: ${r.scrollWidth} > ${r.vw}`)
  check('cabecera sticky', r.stickyTop === 0, `${tag}: top ${r.stickyTop}`)
  check('scroll-padding sigue a la cabecera', r.scrollPadding >= r.headerH, `${tag}: ${r.scrollPadding} < ${r.headerH}`)
  check('ancla bajo la cabecera', r.anchorTop >= r.headerH, `${tag}: ancla en ${r.anchorTop}, cabecera ${r.headerH}`)
  /* Solo en puntero grueso: con ratón, un botón de 31px es perfectamente pulsable. */
  if (mobile) check('objetivos táctiles', r.smallTargets.length === 0, `${tag}: ${r.smallTargets.join(', ')}`)

  console.log(
    `${tag.padEnd(10)} cabecera ${String(r.headerH).padStart(2)}px · scroll-padding ${r.scrollPadding}px · ` +
      `ancla ${r.anchorTop}px${mobile ? ` · táctiles pequeños ${r.smallTargets.length}` : ''}`,
  )
}

await browser.close()

if (failures.length) {
  console.error(`\n${failures.length} problema(s):`)
  for (const f of failures) console.error(`  ✗ ${f}`)
  process.exit(1)
}

console.log(`\n${VIEWPORTS.length} viewports sin problemas.`)
