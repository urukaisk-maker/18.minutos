import { fireEvent, render, screen } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../src/App'
import { getSession } from '../../src/session/store'

beforeAll(() => {
  class IO {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, 'IntersectionObserver', { value: IO, configurable: true })
  Object.defineProperty(window, 'IntersectionObserver', { value: IO, configurable: true })
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    }),
  })
  // jsdom no trae canvas: las demos deben aguantar un contexto nulo
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext
})

describe('capítulo', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('monta el hero, el cronómetro y carga las tres demos diferidas', async () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/Híbridos/)
    expect(screen.getByRole('timer')).toBeTruthy()
    expect(screen.getByText('empezar')).toBeTruthy()
    expect(await screen.findByRole('button', { name: /modo demo/i }, { timeout: 4000 })).toBeTruthy()
    expect(await screen.findByRole('button', { name: /grabar/i }, { timeout: 4000 })).toBeTruthy()
    expect((await screen.findAllByText(/día \d+/i, {}, { timeout: 4000 })).length).toBeGreaterThan(0)
  })

  it('no pide cámara ni micrófono al cargar', async () => {
    const gum = vi.fn()
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: gum } })
    render(<App />)
    await screen.findByRole('button', { name: /modo demo/i }, { timeout: 4000 })
    expect(gum).not.toHaveBeenCalled()
  })

  it('solo el botón Empezar abre la sesión; una demo no la arranca sola', async () => {
    render(<App />)
    const demo = await screen.findByRole('button', { name: /modo demo/i }, { timeout: 4000 })
    fireEvent.click(demo)
    expect(getSession().startedAt).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /empezar la sesión/i }))
    expect(getSession().startedAt).not.toBeNull()
  })
})
