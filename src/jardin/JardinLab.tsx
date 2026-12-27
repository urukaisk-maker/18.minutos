import { useEffect, useMemo, useRef, useState } from 'react'
import SessionHint from '../session/SessionHint'
import GardenVoice from './GardenVoice'
import ShareCard from '../share/ShareCard'
import { setDemoActive, trackEvent } from '../session/store'
import { STORAGE_KEYS } from '../site'
import Plant from './Plant'
import {
  BANDS,
  STAGES,
  addDiary,
  advise,
  applyAction,
  band,
  clock,
  initialState,
  stageOf,
  tick,
  type Action,
  type GardenState,
} from './sim'

const STORAGE_KEY = STORAGE_KEYS.garden

function load(): GardenState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<GardenState>
    if (!parsed || typeof parsed.growth !== 'number') return null
    return { ...initialState(), ...parsed, paused: true }
  } catch {
    return null
  }
}

export default function JardinLab() {
  const [state, setState] = useState<GardenState>(() => load() ?? initialState())
  const [note, setNote] = useState('')
  const stateRef = useRef(state)
  stateRef.current = state

  /* Con el jardín corriendo hay simulación de verdad: el reloj no pide gestos. */
  useEffect(() => {
    setDemoActive('jardin', !state.paused)
    return () => setDemoActive('jardin', false)
  }, [state.paused])
  const saveRef = useRef(0)

  useEffect(() => {
    const now = Date.now()
    if (now - saveRef.current < 1200) return
    saveRef.current = now
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, paused: true }))
    } catch {
      /* almacenamiento lleno o bloqueado: seguimos en memoria */
    }
  }, [state])

  useEffect(() => {
    if (state.paused) return
    const delay = Math.max(120, 900 / state.speed)
    const id = window.setInterval(() => {
      const next = tick(stateRef.current)
      if (next.day !== stateRef.current.day) trackEvent('jardin')
      stateRef.current = next
      setState(next)
    }, delay)
    return () => window.clearInterval(id)
  }, [state.paused, state.speed])

  const act = (a: Action) => {
    trackEvent('jardin')
    setState((s) => applyAction(s, a))
  }

  const rec = useMemo(() => advise(state), [state])
  const stageIdx = stageOf(state.growth)
  const stage = STAGES[stageIdx]
  const nextStage = STAGES[Math.min(STAGES.length - 1, stageIdx + 1)]
  const toNext = Math.max(0, Math.min(1, (state.growth - stage.min) / Math.max(1, nextStage.min - stage.min)))
  const nextAction = rec.action

  const tiles = [
    { label: 'pH', value: state.ph, unit: '', digits: 2, band: BANDS.ph, min: 4.5, max: 7.5 },
    { label: 'EC', value: state.ec, unit: 'mS/cm', digits: 2, band: BANDS.ec, min: 0, max: 3.2 },
    { label: 'Agua', value: state.waterTemp, unit: '°C', digits: 1, band: BANDS.waterTemp, min: 14, max: 30 },
    { label: 'Humedad', value: state.humidity, unit: '%', digits: 0, band: BANDS.humidity, min: 30, max: 95 },
    { label: 'Luz hoy', value: state.light, unit: 'mol', digits: 1, band: BANDS.light, min: 0, max: 26 },
    { label: 'Depósito', value: state.reservoir, unit: '%', digits: 0, band: BANDS.reservoir, min: 0, max: 100 },
  ] as const

  const exportCsv = () => {
    const rows = [
      ['dia', 'hora', 'salud', 'crecimiento', 'etapa', 'nota'],
      ...state.diary.map((d) => [String(d.day), clock({ ...state, minute: d.minute }), String(Math.round(d.health)), String(Math.round(d.growth)), STAGES[stageOf(d.growth)].name, `"${d.note.replace(/"/g, '""')}"`]),
    ]
    const blob = new Blob([rows.map((r) => r.join(';')).join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'diario-de-cultivo.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  }

  return (
    <div className="lab garden-lab">
      <div className="lab-bar">
        <div className="lab-state">
          <span className={`dot ${state.paused ? '' : 'live-green'}`} />
          <span className="mono">día {state.day} · {clock(state)}</span>
          <span className="mono dim">1 día ≈ 43 s</span>
        </div>
        <div className="lab-actions">
          <button className={`btn ${state.paused ? '' : 'is-on'}`} onClick={() => {
                        setState((s) => ({ ...s, paused: !s.paused }))
            }}>
            {state.paused ? 'Reanudar' : 'Pausa'}
          </button>
          <div className="speed mono" role="group" aria-label="Velocidad de simulación">
            {[1, 2, 4].map((v) => (
              <button key={v} className={state.speed === v ? 'on' : ''} onClick={() => setState((s) => ({ ...s, speed: v }))}>×{v}</button>
            ))}
          </div>
          <button className={`btn small ${state.auto ? 'is-on' : ''}`} onClick={() => {
                        trackEvent('jardin')
              setState((s) => ({ ...s, auto: !s.auto }))
            }}>
            asesor {state.auto ? 'auto' : 'manual'}
          </button>
        </div>
      </div>

      <SessionHint active={state.diary.length > 0} />

      <div className="garden-grid">
        <section className="garden-plant">
          <div className="plant-stage">
            <Plant growth={state.growth} health={state.health} />
            <div className="plant-overlay mono">
              <span>etapa {stageIdx + 1}/6</span>
              <span className="dim">{stage.name}</span>
            </div>
          </div>
          <div className="plant-stats">
            <div className="bar-row">
              <span className="mono dim tiny">crecimiento</span>
              <b className="mono">{Math.round(state.growth)}%</b>
            </div>
            <div className="bar"><i className="green" style={{ width: `${state.growth}%` }} /></div>
            <div className="bar-row">
              <span className="mono dim tiny">salud</span>
              <b className="mono">{Math.round(state.health)}%</b>
            </div>
            <div className="bar"><i className={state.health < 60 ? 'amber' : 'teal'} style={{ width: `${state.health}%` }} /></div>
            <div className="bar-row">
              <span className="mono dim tiny">hacia {nextStage.name}</span>
              <b className="mono">{Math.round(toNext * 100)}%</b>
            </div>
            <div className="bar"><i className="dim" style={{ width: `${toNext * 100}%` }} /></div>
            <p className="fine tight">{stage.note}</p>
          </div>
        </section>

        <section className="garden-sensors">
          <div className="tiles">
            {tiles.map((t) => {
              const sev = band(t.value, t.band)
              const pos = Math.max(0, Math.min(1, (t.value - t.min) / (t.max - t.min)))
              const band0 = Math.max(0, Math.min(1, (t.band[0] - t.min) / (t.max - t.min)))
              const band1 = Math.max(0, Math.min(1, (t.band[1] - t.min) / (t.max - t.min)))
              return (
                <article key={t.label} className={`tile sev-${sev}`}>
                  <header className="mono dim tiny">{t.label}</header>
                  <p className="tile-value mono">
                    {t.value.toFixed(t.digits)}
                    {t.unit && <small>{t.unit}</small>}
                  </p>
                  <div className="tile-bar">
                    <span className="ideal" style={{ left: `${band0 * 100}%`, width: `${Math.max(2, (band1 - band0) * 100)}%` }} />
                    <i style={{ left: `${pos * 100}%` }} />
                  </div>
                  <footer className="mono tiny">{t.band[0]}–{t.band[1]}</footer>
                </article>
              )
            })}
          </div>

          <div className={`advisor sev-${rec.severity}`}>
            <div className="advisor-head">
              <span className="mono tiny">asesor local · reglas + series</span>
              <span className={`dot ${rec.severity === 'alert' ? 'err' : rec.severity === 'warn' ? 'warn' : 'live-green'}`} />
            </div>
            <p className="advisor-text">{rec.text}</p>
            <div className="advisor-actions">
              {nextAction && (
                <button className="btn small accent-green" onClick={() => act(nextAction)}>
                  {rec.cta ?? 'Aplicar'}
                </button>
              )}
              <span className="mono dim tiny">{state.auto ? 'autoactuando dentro de banda' : 'modo manual: decides tú'}</span>
            </div>
          </div>

          <div className="actions">
            <button className="btn small" onClick={() => act('water')}>Regar</button>
            <button className="btn small" onClick={() => act('nutrients')}>Nutrientes</button>
            <button className="btn small" onClick={() => act('phUp')}>pH +</button>
            <button className="btn small" onClick={() => act('phDown')}>pH −</button>
            <button className="btn small" onClick={() => act('refresh')}>Renovar 30%</button>
            <button className={`btn small ${state.lampOn ? 'is-on' : ''}`} onClick={() => act('lamp')}>
              Luz {state.lampOn ? 'on' : 'off'}
            </button>
          </div>
        </section>
      </div>

      <div className="garden-lower">
        <section className="console">
          <header className="mono tiny dim">registro del cultivo</header>
          <ul>
            {state.log.slice(0, 7).map((l) => (
              <li key={l.id} className={`mono sev-${l.severity}`}>
                <span className="dim">d{l.day} {String(Math.floor(l.minute / 60)).padStart(2, '0')}:{String(l.minute % 60).padStart(2, '0')}</span>
                <span>{l.text}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="diary">
          <header className="diary-head">
            <span className="mono tiny dim">diario visual · {state.diary.length} entradas</span>
            <GardenVoice entries={state.diary} />
            <button className="btn ghost tiny-btn" onClick={exportCsv} disabled={!state.diary.length}>CSV</button>
            <ShareCard
              label="Tarjeta"
              makeInput={() => ({
                kind: 'jardin' as const,
                data: {
                  day: state.day,
                  health: state.health,
                  growth: state.growth,
                  stage: stage.name,
                  ph: state.ph,
                  ec: state.ec,
                },
              })}
            />
          </header>
          <form
            className="diary-form"
            onSubmit={(e) => {
              e.preventDefault()
              setState((s) => addDiary(s, note))
              setNote('')
            }}
          >
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Qué ves hoy: hoja nueva, punta seca, olor…" aria-label="Nota del diario" />
            <button className="btn small accent-green" type="submit">Añadir</button>
          </form>
          <ul className="diary-list">
            {state.diary.slice(0, 4).map((d) => (
              <li key={d.id}>
                <div className="thumb"><Plant growth={d.growth} health={d.health} compact /></div>
                <div className="diary-body">
                  <span className="mono tiny dim">día {d.day} · {STAGES[stageOf(d.growth)].name} · salud {Math.round(d.health)}%</span>
                  <p>{d.note}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
