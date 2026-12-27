import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import SessionHint from '../../src/session/SessionHint'
import { resetHintForTests } from '../../src/session/hint'
import { getSession, resetSession } from '../../src/session/store'

describe('aviso de medición sin sesión', () => {
  beforeEach(() => {
    resetSession()
    resetHintForTests()
  })

  it('aparece con una medición en marcha y sin sesión', () => {
    render(<SessionHint active />)
    expect(screen.getByText(/no está en ninguna sesión/i)).toBeTruthy()
    expect(screen.getByRole('button', { name: /empezar sesión/i })).toBeTruthy()
  })

  it('no aparece si no hay medición o si la sesión ya está abierta', () => {
    const { rerender } = render(<SessionHint active={false} />)
    expect(screen.queryByText(/no está en ninguna sesión/i)).toBeNull()

    rerender(<SessionHint active />)
    fireEvent.click(screen.getByRole('button', { name: /empezar sesión/i }))
    expect(getSession().startedAt).not.toBeNull()
    expect(screen.queryByText(/no está en ninguna sesión/i)).toBeNull()
  })

  it('el aviso no arranca la sesión por su cuenta', () => {
    render(<SessionHint active />)
    expect(getSession().startedAt).toBeNull()
  })

  it('se descarta y no vuelve hasta recargar', () => {
    const { rerender } = render(<SessionHint active />)
    fireEvent.click(screen.getByRole('button', { name: /descartar aviso/i }))
    expect(screen.queryByText(/no está en ninguna sesión/i)).toBeNull()

    rerender(<SessionHint active />)
    expect(screen.queryByText(/no está en ninguna sesión/i)).toBeNull()

    // una recarga de verdad reinicia el estado en memoria
    resetHintForTests()
    rerender(<SessionHint active />)
    expect(screen.getByText(/no está en ninguna sesión/i)).toBeTruthy()
  })
})
