import { render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import Glossary from '../../src/content/Glossary'
import References from '../../src/content/References'
import { PROJECT_EXTRA } from '../../src/content/projectExtra'

const restoreHash = () => {
  window.history.replaceState(null, '', window.location.pathname)
}

afterEach(restoreHash)

describe('anexos editoriales', () => {
  it('cada demo tiene «qué no funciona» y «cómo continuar»', () => {
    const demos = Object.keys(PROJECT_EXTRA).sort()
    expect(demos).toEqual(['jardin', 'pulso', 'voz'])

    for (const key of demos) {
      const extra = PROJECT_EXTRA[key]
      expect(extra.limits.length).toBe(4)
      expect(extra.next.length).toBe(3)
      for (const line of [...extra.limits, ...extra.next]) {
        expect(line.trim().length).toBeGreaterThan(30)
      }
    }
  })

  it('el glosario lista los 13 términos con ids únicos', () => {
    const { container } = render(<Glossary />)
    const items = Array.from(container.querySelectorAll('details'))
    expect(items).toHaveLength(13)

    const ids = items.map((el) => el.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id.startsWith('glosario-')).toBe(true)
  })

  it('todos los términos enlazados desde cada demo existen en el glosario', () => {
    const { container } = render(<Glossary />)
    const ids = new Set(Array.from(container.querySelectorAll('details')).map((el) => el.id))

    const linked = Object.values(PROJECT_EXTRA).flatMap((extra) => extra.terms)
    expect(linked.length).toBeGreaterThan(0)
    for (const term of linked) {
      expect(ids.has(`glosario-${term.id}`), `falta el término ${term.id}`).toBe(true)
      expect(term.label.trim().length).toBeGreaterThan(1)
    }
  })

  it('llegar con #glosario-ppg abre ese término', () => {
    window.history.replaceState(null, '', '#glosario-ppg')
    const { container } = render(<Glossary />)
    const target = container.querySelector<HTMLDetailsElement>('#glosario-ppg')
    expect(target).toBeTruthy()
    expect(target!.open).toBe(true)

    const other = container.querySelector<HTMLDetailsElement>('#glosario-yin')
    expect(other!.open).toBe(false)
  })

  it('las referencias se agrupan por demo y abren en pestaña nueva', () => {
    const { container } = render(<References />)
    const groups = container.querySelectorAll('.ref-group')
    expect(groups).toHaveLength(3)

    expect(container.querySelectorAll('.ref-list li')).toHaveLength(13)

    const links = Array.from(container.querySelectorAll('a'))
    expect(links.length).toBeGreaterThanOrEqual(10)
    for (const a of links) {
      expect(a.getAttribute('target')).toBe('_blank')
      expect(a.getAttribute('rel')).toBe('noopener noreferrer')
      expect(a.getAttribute('href')).toMatch(/^https:\/\//)
    }
  })
})
