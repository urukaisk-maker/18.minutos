import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SessionTimer from '../../src/session/SessionTimer'
import { getSession, resetSession, trackEvent } from '../../src/session/store'

function startButton() {
  return screen.getByRole('button', { name: /empezar la sesión de 18 minutos/i })
}

describe('cronómetro: comportamiento', () => {
  beforeEach(() => {
    localStorage.clear()
    resetSession()
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-27T10:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('arranca en 18:00, avanza y marca el hito de 4 minutos', async () => {
    render(<SessionTimer />)
    expect(screen.getByText('18:00')).toBeTruthy()
    expect(screen.getByText('empezar')).toBeTruthy()

    fireEvent.click(startButton())
    expect(getSession().startedAt).not.toBeNull()
    expect(screen.getByText('quedan')).toBeTruthy()

    await act(async () => {
      vi.advanceTimersByTime(4 * 60 * 1000)
    })
    expect(screen.getByText('14:00')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /quedan 14 minutos/i }))
    const done = document.querySelectorAll('.session-milestones li.done')
    expect(done.length).toBe(1)
    expect(done[0].textContent).toContain('04′')

    const live = document.querySelector('[role="timer"]')
    expect(live?.textContent).toContain('Faltan 14 minutos')
  })

  it('anuncia el hito de 12 minutos al llegar', async () => {
    render(<SessionTimer />)
    fireEvent.click(startButton())
    for (let minute = 0; minute < 12; minute++) {
      await act(async () => {
        vi.advanceTimersByTime(60 * 1000)
      })
      // leer la página cuenta como actividad: scroll o gestos mantienen el reloj
      await act(async () => {
        fireEvent.pointerDown(window)
      })
    }
    expect(screen.getByText('06:00')).toBeTruthy()
    const regions = [...document.querySelectorAll('[aria-live="polite"]')].map((n) => n.textContent)
    expect(regions.some((text) => text?.includes('Doce minutos'))).toBe(true)
  })

  it('se pausa a los cinco minutos sin gestos y deja de sumar', async () => {
    render(<SessionTimer />)
    fireEvent.click(startButton())

    await act(async () => {
      vi.advanceTimersByTime(60 * 1000)
    })
    expect(screen.getByText('17:00')).toBeTruthy()

    await act(async () => {
      vi.advanceTimersByTime(30 * 60 * 1000)
    })
    expect(document.querySelector('.session-time')?.textContent).toBe('13:00')
    expect(screen.getByText('pausada')).toBeTruthy()
    expect(getSession().activeMs).toBe(300 * 1000)
  })

  it('cualquier gesto reanuda la cuenta', async () => {
    render(<SessionTimer />)
    fireEvent.click(startButton())
    await act(async () => {
      vi.advanceTimersByTime(10 * 60 * 1000)
    })
    expect(screen.getByText('pausada')).toBeTruthy()
    expect(screen.getByText('13:00')).toBeTruthy()

    await act(async () => {
      fireEvent.pointerDown(window)
    })
    await act(async () => {
      vi.advanceTimersByTime(60 * 1000)
    })
    expect(screen.getByText('12:00')).toBeTruthy()
  })

  it('reiniciar pide confirmación y vuelve a 18:00', async () => {
    render(<SessionTimer />)
    fireEvent.click(startButton())
    fireEvent.click(screen.getByRole('button', { name: /abrir resumen/i }))

    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar sesión' }))
    expect(screen.getByRole('button', { name: /sí, empezar de cero/i })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /sí, empezar de cero/i }))
    expect(getSession().startedAt).toBeNull()
    expect(screen.getByText('18:00')).toBeTruthy()
    expect(screen.getByText('empezar')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Reiniciar sesión' })).toBeNull()
  })

  it('avisa cuando la sesión anterior caducó por inactividad', () => {
    localStorage.setItem('18m.session.expired', String(Date.now()))
    render(<SessionTimer />)
    expect(screen.getByText(/se cerró por inactividad/i)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /entendido/i }))
    expect(screen.queryByText(/se cerró por inactividad/i)).toBeNull()
    expect(localStorage.getItem('18m.session.expired')).toBeNull()
  })

  it('el aviso de caducidad no arranca la sesión al tocar', () => {
    localStorage.setItem('18m.session.expired', String(Date.now()))
    render(<SessionTimer />)
    fireEvent.pointerDown(window)
    fireEvent.scroll(window)
    expect(screen.getByText('empezar')).toBeTruthy()
    expect(getSession().startedAt).toBeNull()
  })

  it('descarga un resumen con lo medido en la sesión', async () => {
    const blobs: Blob[] = []
    const createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob)
      return 'blob:resumen'
    })
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    const downloads: string[] = []
    const originalClick = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function () {
      downloads.push(this.download)
    }

    try {
      render(<SessionTimer />)
      fireEvent.click(startButton())
      await act(async () => {
        trackEvent('pulso')
        trackEvent('pulso')
      })
      fireEvent.click(screen.getByRole('button', { name: /abrir resumen/i }))
      fireEvent.click(screen.getByRole('button', { name: /descargar resumen/i }))

      expect(createObjectURL).toHaveBeenCalledTimes(1)
      expect(blobs[0].size).toBeGreaterThan(0)
      const text = await blobs[0].text()
      expect(text).toContain('Mediciones de pulso: 2')
      expect(text).toContain('Tiempo activo: 00:00 de 18:00')
      expect(text).toContain('no han salido del dispositivo')
      expect(downloads).toHaveLength(1)
      expect(downloads[0]).toMatch(/^18minutos-sesion-\d{8}-\d{4}\.txt$/)
    } finally {
      HTMLAnchorElement.prototype.click = originalClick
    }
  })

  it('el anillo es decorativo y el tiempo vive en una región timer', () => {
    render(<SessionTimer />)
    const svg = document.querySelector('.session-ring')
    expect(svg?.getAttribute('aria-hidden')).toBe('true')
    const timer = document.querySelector('[role="timer"]')
    expect(timer?.getAttribute('aria-live')).toBe('polite')
  })
})
