import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ShareCard from '../../src/share/ShareCard'

const gradient = { addColorStop() {} }
const ctx = {
  createLinearGradient: () => gradient,
  createRadialGradient: () => gradient,
  fillRect() {},
  fillText() {},
  measureText: (text: string) => ({ width: text.length * 9 }),
  beginPath() {},
  moveTo() {},
  lineTo() {},
  stroke() {},
  set fillStyle(_v: string) {},
  set strokeStyle(_v: string) {},
  set lineWidth(_v: number) {},
  set lineJoin(_v: string) {},
  set shadowColor(_v: string) {},
  set shadowBlur(_v: number) {},
  set font(_v: string) {},
  set textAlign(_v: string) {},
}

const input = {
  kind: 'pulso' as const,
  data: {
    bpm: 71,
    sqi: 0.9,
    rmssd: 38,
    respiration: 13,
    perfusion: 2.1,
    activation: 28,
    wave: [0, 1, -1, 0.5, -0.5],
  },
}

beforeEach(() => {
  HTMLCanvasElement.prototype.getContext = (() => ctx) as unknown as typeof HTMLCanvasElement.prototype.getContext
  Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
    configurable: true,
    value(callback: BlobCallback) {
      callback(new Blob(['png'], { type: 'image/png' }))
    },
  })
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:tarjeta') })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
})

describe('botón de tarjeta', () => {
  it('genera la imagen, la describe con un alt correcto y ofrece descarga', async () => {
    render(<ShareCard makeInput={() => input} />)
    fireEvent.click(screen.getByRole('button', { name: /crear tarjeta png/i }))

    const img = await screen.findByRole('img')
    expect(img.getAttribute('alt')).toBe(
      'Tarjeta de tu pulso: 71 ppm, calidad 90%, 38 ms de HRV, respiración 13 rpm.',
    )
    expect(img.getAttribute('src')).toBe('blob:tarjeta')

    const download = screen.getByRole('link', { name: /descargar png/i })
    expect(download.getAttribute('download')).toMatch(/^18minutos-pulso-\d{8}-\d{4}\.png$/)
  })

  it('no dibuja si no hay datos y explica por qué está deshabilitado', () => {
    const makeInput = vi.fn(() => null)
    render(<ShareCard makeInput={makeInput} disabled disabledHint="Mide antes de crear la tarjeta" />)
    const button = screen.getByRole('button', { name: /crear tarjeta png/i }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
    expect(button.getAttribute('title')).toBe('Mide antes de crear la tarjeta')
    fireEvent.click(button)
    expect(makeInput).not.toHaveBeenCalled()
  })

  it('no muestra «Compartir» si el navegador no soporta Web Share con archivos', async () => {
    render(<ShareCard makeInput={() => input} />)
    fireEvent.click(screen.getByRole('button', { name: /crear tarjeta png/i }))
    await screen.findByRole('img')
    expect(screen.queryByRole('button', { name: /^compartir$/i })).toBeNull()
  })
})

describe('ciclo de vida del blob', () => {
  it('se puede descargar varias veces y solo se revoca al cerrar', async () => {
    render(<ShareCard makeInput={() => input} />)
    fireEvent.click(screen.getByRole('button', { name: /crear tarjeta png/i }))
    await screen.findByRole('img')

    const download = screen.getByRole('link', { name: /descargar png/i })
    fireEvent.click(download)
    fireEvent.click(download)
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
    expect(download.getAttribute('href')).toBe('blob:tarjeta')

    fireEvent.click(screen.getByText('Cerrar'))
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:tarjeta')
    expect(screen.queryByRole('img')).toBeNull()
  })
})
