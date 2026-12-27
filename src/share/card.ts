/**
 * Tarjetas PNG compartibles, dibujadas en el navegador.
 *
 * Nada se sube a un servidor: un canvas de 1200×630 (el mismo formato que la
 * imagen social), `toBlob` y un enlace de descarga. Si el navegador ofrece Web
 * Share con archivos, el componente añade el botón de compartir.
 */

const W = 1200
const H = 630

export type PulsoCardData = {
  bpm: number
  sqi: number
  rmssd: number | null
  respiration: number | null
  perfusion: number
  activation: number
  /** Última ventana filtrada y normalizada, si hay señal. */
  wave?: number[] | null
}

export type VozCardData = {
  f0Median: number
  f0Low: number
  f0High: number
  centroid: number
  wordsPerMinute: number
  histogram: number[]
}

export type JardinCardData = {
  day: number
  health: number
  growth: number
  stage: string
  ph: number
  ec: number
}

export type CardInput =
  | { kind: 'pulso'; data: PulsoCardData }
  | { kind: 'voz'; data: VozCardData }
  | { kind: 'jardin'; data: JardinCardData }

export type CardKind = CardInput['kind']

const THEME: Record<CardKind, { accent: string; title: string; eyebrow: string }> = {
  pulso: { accent: '#ff6482', title: 'Tu pulso, en una tarjeta', eyebrow: 'PPG POR CÁMARA · LOCAL' },
  voz: { accent: '#9d8cff', title: 'Tu huella de voz', eyebrow: 'YIN · 70–350 HZ · LOCAL' },
  jardin: { accent: '#c2f04a', title: 'Tu jardín, día a día', eyebrow: 'HIDROPONÍA SIMULADA · LOCAL' },
}

function rgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '')
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/**
 * Carga las tipografías antes de dibujar: si no, el canvas usa la de sistema.
 * Con `timeoutMs` limitado, una red lenta no deja el botón colgado: a los 2 s
 * se dibuja con lo que haya.
 */
export async function loadCardFonts(timeoutMs = 2000): Promise<void> {
  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts
  if (!fonts?.load) return
  const loading = Promise.all([
    fonts.load('600 62px "Instrument Serif"'),
    fonts.load('500 28px Inter'),
    fonts.load('400 20px "JetBrains Mono"'),
  ]).catch(() => undefined)

  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs)
  })
  try {
    await Promise.race([loading, timeout])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export function cardAlt(input: CardInput): string {
  if (input.kind === 'pulso') {
    const d = input.data
    const hrv = d.rmssd !== null ? `${Math.round(d.rmssd)} ms de HRV` : 'sin HRV fiable'
    const resp = d.respiration !== null ? `respiración ${Math.round(d.respiration)} rpm` : 'respiración sin estimar'
    return `Tarjeta de tu pulso: ${d.bpm} ppm, calidad ${Math.round(d.sqi * 100)}%, ${hrv}, ${resp}.`
  }
  if (input.kind === 'voz') {
    const d = input.data
    return `Tarjeta de tu perfil de voz: ${Math.round(d.f0Median)} Hz de mediana, rango ${Math.round(
      d.f0Low,
    )}–${Math.round(d.f0High)} Hz, cadencia ${d.wordsPerMinute} palabras por minuto.`
  }
  const d = input.data
  return `Tarjeta de tu jardín: día ${d.day}, salud ${Math.round(d.health)}%, crecimiento ${Math.round(
    d.growth,
  )}%, etapa ${d.stage}.`
}

export function cardFileName(kind: CardKind, now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(
    now.getMinutes(),
  )}`
  return `18minutos-${kind}-${stamp}.png`
}

function drawBackground(ctx: CanvasRenderingContext2D, accent: string) {
  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#08100d')
  bg.addColorStop(1, '#050807')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  const halo = ctx.createRadialGradient(W * 0.8, H * 0.18, 0, W * 0.8, H * 0.18, W * 0.72)
  halo.addColorStop(0, rgba(accent, 0.16))
  halo.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, W, H)

  ctx.strokeStyle = 'rgba(190, 230, 210, 0.055)'
  ctx.lineWidth = 1
  for (let x = 60; x < W; x += 60) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, H)
    ctx.stroke()
  }
  for (let y = 60; y < H; y += 60) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(W, y)
    ctx.stroke()
  }
}

function drawHeader(ctx: CanvasRenderingContext2D, accent: string, eyebrow: string, title: string) {
  ctx.textAlign = 'left'
  ctx.fillStyle = accent
  ctx.font = '500 22px "JetBrains Mono", ui-monospace, monospace'
  ctx.fillText(`18.MINUTOS · CAPÍTULO 03 · ${eyebrow}`, 72, 92)

  ctx.fillStyle = '#e9f3ec'
  ctx.font = '600 58px "Instrument Serif", Georgia, serif'
  ctx.fillText(title, 72, 168)
}

function drawFooter(ctx: CanvasRenderingContext2D, accent: string) {
  ctx.strokeStyle = 'rgba(190, 230, 210, 0.16)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(72, H - 92)
  ctx.lineTo(W - 72, H - 92)
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.fillStyle = 'rgba(233, 243, 236, 0.55)'
  ctx.font = '400 18px "JetBrains Mono", ui-monospace, monospace'
  ctx.fillText('urukais.com · CC BY-NC-SA 4.0 · generada en tu navegador', 72, H - 54)

  ctx.textAlign = 'right'
  ctx.fillStyle = accent
  ctx.fillText('18minutos.urukais.com', W - 72, H - 54)
  ctx.textAlign = 'left'
}

function drawBigMetric(
  ctx: CanvasRenderingContext2D,
  accent: string,
  value: string,
  unit: string,
  label: string,
  x: number,
  y: number,
) {
  ctx.fillStyle = accent
  ctx.font = '600 92px "JetBrains Mono", ui-monospace, monospace'
  ctx.fillText(value, x, y)
  const width = ctx.measureText(value).width
  ctx.fillStyle = 'rgba(233, 243, 236, 0.75)'
  ctx.font = '500 26px "JetBrains Mono", ui-monospace, monospace'
  ctx.fillText(unit, x + width + 14, y)
  ctx.fillStyle = '#7f968d'
  ctx.font = '400 19px "JetBrains Mono", ui-monospace, monospace'
  ctx.fillText(label, x, y + 32)
}

function drawRows(
  ctx: CanvasRenderingContext2D,
  rows: Array<[string, string]>,
  x: number,
  y: number,
  columns = 2,
) {
  const colWidth = 230
  rows.forEach(([label, value], i) => {
    const cx = x + (i % columns) * colWidth
    const cy = y + Math.floor(i / columns) * 74
    ctx.fillStyle = '#7f968d'
    ctx.font = '400 17px "JetBrains Mono", ui-monospace, monospace'
    ctx.fillText(label.toUpperCase(), cx, cy)
    ctx.fillStyle = '#e9f3ec'
    ctx.font = '500 30px "JetBrains Mono", ui-monospace, monospace'
    ctx.fillText(value, cx, cy + 34)
  })
}

function drawWave(ctx: CanvasRenderingContext2D, accent: string, wave: number[]) {
  const x0 = 700
  const x1 = W - 96
  const y0 = 250
  const h = 240
  const mid = y0 + h / 2

  ctx.strokeStyle = 'rgba(190, 230, 210, 0.12)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x0, mid)
  ctx.lineTo(x1, mid)
  ctx.stroke()

  const grad = ctx.createLinearGradient(x0, 0, x1, 0)
  grad.addColorStop(0, rgba(accent, 0.25))
  grad.addColorStop(0.4, accent)
  grad.addColorStop(1, '#ffd0a8')
  ctx.strokeStyle = grad
  ctx.lineWidth = 3
  ctx.lineJoin = 'round'
  ctx.shadowColor = rgba(accent, 0.5)
  ctx.shadowBlur = 16
  ctx.beginPath()
  for (let i = 0; i < wave.length; i++) {
    const x = x0 + (i / (wave.length - 1)) * (x1 - x0)
    const v = Math.max(-1.2, Math.min(1.2, wave[i]))
    const y = mid - v * (h * 0.4)
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.shadowBlur = 0
}

function drawHistogram(ctx: CanvasRenderingContext2D, accent: string, bins: number[]) {
  const x0 = 700
  const x1 = W - 96
  const base = 470
  const h = 210
  const n = Math.max(1, bins.length)
  const bw = (x1 - x0) / n

  bins.forEach((value, i) => {
    const bh = Math.max(6, Math.min(1, value) * h)
    ctx.fillStyle = i === 0 ? rgba(accent, 0.5) : rgba(accent, 0.32 + Math.min(0.5, value))
    ctx.fillRect(x0 + i * bw, base - bh, Math.max(2, bw - 4), bh)
  })

  ctx.strokeStyle = 'rgba(190, 230, 210, 0.2)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x0, base)
  ctx.lineTo(x1, base)
  ctx.stroke()

  ctx.fillStyle = '#7f968d'
  ctx.font = '400 16px "JetBrains Mono", ui-monospace, monospace'
  ctx.fillText('70 Hz', x0, base + 26)
  ctx.textAlign = 'right'
  ctx.fillText('350 Hz', x1, base + 26)
  ctx.textAlign = 'left'
}

function drawBars(
  ctx: CanvasRenderingContext2D,
  accent: string,
  rows: Array<[string, number]>,
) {
  const x0 = 720
  const x1 = W - 110
  rows.forEach(([label, value], i) => {
    const y = 280 + i * 96
    ctx.fillStyle = '#7f968d'
    ctx.font = '400 17px "JetBrains Mono", ui-monospace, monospace'
    ctx.fillText(label.toUpperCase(), x0, y - 12)

    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)'
    ctx.fillRect(x0, y, x1 - x0, 10)
    ctx.fillStyle = accent
    ctx.fillRect(x0, y, ((x1 - x0) * Math.max(0, Math.min(100, value))) / 100, 10)

    ctx.fillStyle = '#e9f3ec'
    ctx.font = '500 20px "JetBrains Mono", ui-monospace, monospace'
    ctx.textAlign = 'right'
    ctx.fillText(`${Math.round(value)}%`, x1, y - 12)
    ctx.textAlign = 'left'
  })
}

export async function renderCard(input: CardInput): Promise<Blob | null> {
  if (typeof document === 'undefined') return null
  await loadCardFonts()

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const theme = THEME[input.kind]
  drawBackground(ctx, theme.accent)

  if (input.kind === 'pulso') {
    const d = input.data
    drawHeader(ctx, theme.accent, theme.eyebrow, theme.title)
    drawBigMetric(
      ctx,
      theme.accent,
      String(d.bpm),
      'ppm',
      `frecuencia · activación ${d.activation}/100`,
      72,
      300,
    )
    drawRows(
      ctx,
      [
        ['calidad SQI', `${Math.round(d.sqi * 100)}%`],
        ['HRV RMSSD', d.rmssd !== null ? `${Math.round(d.rmssd)} ms` : '—'],
        ['respiración', d.respiration !== null ? `${Math.round(d.respiration)} rpm` : '—'],
        ['perfusión rel.', `${d.perfusion.toFixed(2)}%`],
      ],
      72,
      400,
    )
    if (d.wave && d.wave.length > 8) drawWave(ctx, theme.accent, d.wave)
  } else if (input.kind === 'voz') {
    const d = input.data
    drawHeader(ctx, theme.accent, theme.eyebrow, theme.title)
    drawBigMetric(ctx, theme.accent, String(Math.round(d.f0Median)), 'Hz', 'tono mediano', 72, 300)
    drawRows(
      ctx,
      [
        ['rango p10–p90', `${Math.round(d.f0Low)}–${Math.round(d.f0High)}`],
        ['brillo', `${Math.round(d.centroid)} Hz`],
        ['cadencia', `${d.wordsPerMinute} ppm`],
      ],
      72,
      400,
    )
    drawHistogram(ctx, theme.accent, d.histogram)
  } else {
    const d = input.data
    drawHeader(ctx, theme.accent, theme.eyebrow, theme.title)
    drawBigMetric(ctx, theme.accent, String(d.day), 'días', `etapa · ${d.stage}`, 72, 300)
    drawRows(
      ctx,
      [
        ['pH', d.ph.toFixed(2)],
        ['EC', `${d.ec.toFixed(2)} mS`],
        ['salud', `${Math.round(d.health)}%`],
        ['crecimiento', `${Math.round(d.growth)}%`],
      ],
      72,
      400,
    )
    drawBars(ctx, theme.accent, [
      ['salud', d.health],
      ['crecimiento', d.growth],
    ])
  }

  drawFooter(ctx, theme.accent)

  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') {
      resolve(null)
      return
    }
    canvas.toBlob((blob) => resolve(blob), 'image/png')
  })
}
