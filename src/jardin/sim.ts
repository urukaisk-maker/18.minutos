/** Simulador de hidroponía doméstica: física simple + asesor de reglas local. */

export type Severity = 'ok' | 'warn' | 'alert'
export type Action = 'water' | 'nutrients' | 'phUp' | 'phDown' | 'lamp' | 'refresh'

export type LogEntry = {
  id: string
  day: number
  minute: number
  severity: Severity | 'info'
  text: string
}

export type DiaryEntry = {
  id: string
  day: number
  minute: number
  health: number
  growth: number
  note: string
}

export type GardenState = {
  day: number
  minute: number
  ph: number
  ec: number
  waterTemp: number
  humidity: number
  light: number
  reservoir: number
  health: number
  growth: number
  lampOn: boolean
  auto: boolean
  paused: boolean
  speed: number
  log: LogEntry[]
  diary: DiaryEntry[]
  revision: number
}

const uid = () => Math.random().toString(36).slice(2, 9)
const clamp = (v: number, a = 0, b = 100) => Math.min(b, Math.max(a, v))
const round = (v: number, d = 2) => Math.round(v * 10 ** d) / 10 ** d

export const STAGES = [
  { name: 'germinación', min: 0, note: 'La semilla abre en el cubo de lana de roca.' },
  { name: 'plántula', min: 8, note: 'Primeras hojas reales. Luz suave, EC baja.' },
  { name: 'vegetativo', min: 22, note: 'Explosión de hojas. Aquí se define el tamaño.' },
  { name: 'vegetativo pleno', min: 42, note: 'Raíces en la solución. Vigila pH cada día.' },
  { name: 'floración', min: 66, note: 'Menos nitrógeno, más potasio y fósforo.' },
  { name: 'cosecha', min: 88, note: 'Listo para cortar. Apunta sabor y fecha.' },
]

export const stageOf = (growth: number) => {
  let idx = 0
  for (let i = 0; i < STAGES.length; i++) if (growth >= STAGES[i].min) idx = i
  return idx
}

export const BANDS = {
  ph: [5.5, 6.5] as [number, number],
  ec: [1.2, 2.4] as [number, number],
  waterTemp: [18, 24] as [number, number],
  humidity: [55, 78] as [number, number],
  light: [10, 20] as [number, number],
  reservoir: [25, 100] as [number, number],
}

export function initialState(): GardenState {
  return {
    day: 1,
    minute: 8 * 60,
    ph: 6.1,
    ec: 1.6,
    waterTemp: 21.2,
    humidity: 61,
    light: 3.1,
    reservoir: 82,
    health: 92,
    growth: 3,
    lampOn: true,
    auto: true,
    paused: false,
    speed: 1,
    revision: 0,
    log: [
      { id: uid(), day: 1, minute: 8 * 60, severity: 'info', text: 'Sistema iniciado. Bomba y lámpara en ciclo 12/12.' },
      { id: uid(), day: 1, minute: 8 * 60, severity: 'ok', text: 'Sensores calibrados: pH 7.00 y EC 1.41.' },
    ],
    diary: [
      { id: uid(), day: 1, minute: 8 * 60, health: 92, growth: 3, note: 'Montaje listo. Lechuga hoja de roble en cubo de lana de roca.' },
    ],
  }
}

const addLog = (s: GardenState, text: string, severity: Severity | 'info'): GardenState => ({
  ...s,
  log: [{ id: uid(), day: s.day, minute: s.minute, severity, text }, ...s.log].slice(0, 40),
})

const clockBack = (minute: number) => `${String(Math.floor(minute / 60) % 24).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`

export const clock = (s: GardenState) => clockBack(s.minute)

export function applyAction(s: GardenState, action: Action): GardenState {
  let next = s
  switch (action) {
    case 'water':
      next = { ...s, reservoir: clamp(s.reservoir + 22), health: clamp(s.health + 1) }
      next = addLog(next, 'Riego manual: +22% de depósito, bomba 60 s.', 'info')
      break
    case 'nutrients':
      next = { ...s, ec: round(s.ec + 0.28), ph: round(s.ph - 0.06) }
      next = addLog(next, `Nutrientes A+B: EC ${round(next.ec)} mS/cm.`, 'info')
      break
    case 'phUp':
      next = { ...s, ph: round(s.ph + 0.22) }
      next = addLog(next, `Corrección de pH: ${round(next.ph)} (sube).`, 'info')
      break
    case 'phDown':
      next = { ...s, ph: round(s.ph - 0.22) }
      next = addLog(next, `Corrección de pH: ${round(next.ph)} (baja).`, 'info')
      break
    case 'lamp':
      next = { ...s, lampOn: !s.lampOn }
      next = addLog(next, `Lámpara ${next.lampOn ? 'encendida' : 'apagada'}.`, 'info')
      break
    case 'refresh': {
      const keep = clamp(s.ec * 0.35, 0.9, 1.6)
      next = { ...s, ph: 5.8, ec: round(keep), waterTemp: round(s.waterTemp - 0.8), reservoir: clamp(s.reservoir - 8), health: clamp(s.health + 2) }
      next = addLog(next, `Renovado el 30% de la solución: pH ${round(next.ph)}, EC ${round(next.ec)}.`, 'info')
      break
    }
  }
  return { ...next, revision: next.revision + 1 }
}

export function advise(s: GardenState): { severity: Severity; text: string; action?: Action; cta?: string } {
  if (s.reservoir < 25) return { severity: 'alert', text: 'Depósito por debajo del 25%: la bomba puede aspirar aire y quemar raíces.', action: 'water', cta: 'Rellenar' }
  if (s.ph < 5.4) return { severity: 'alert', text: `pH ${s.ph.toFixed(2)}: ácido. Bloquea el calcio y frena la raíz.`, action: 'phUp', cta: 'Subir pH' }
  if (s.ph > 6.7) return { severity: 'alert', text: `pH ${s.ph.toFixed(2)}: el hierro deja de ser absorbible en minutos.`, action: 'phDown', cta: 'Bajar pH' }
  if (s.ec < 1.05) return { severity: 'warn', text: `EC ${s.ec.toFixed(2)}: las plantas se quedan sin sales. Toca A+B.`, action: 'nutrients', cta: 'Nutrir' }
  if (s.ec > 2.65) return { severity: 'warn', text: `EC ${s.ec.toFixed(2)}: sales acumuladas. Renueva parte de la solución.`, action: 'refresh', cta: 'Renovar' }
  if (s.waterTemp > 24.5) return { severity: 'warn', text: `Agua a ${s.waterTemp.toFixed(1)} °C: poco oxígeno disuelto y riesgo de raíz. Apaga la lámpara un rato.`, action: 'lamp', cta: 'Apagar lámpara' }
  if (s.humidity > 80) return { severity: 'warn', text: `Humedad ${Math.round(s.humidity)}%: mildiu en tres días si no ventila.` }
  if (s.light < 8 && s.minute > 18 * 60) return { severity: 'warn', text: `Solo ${s.light.toFixed(1)} mol de luz hoy. Alarga el fotoperiodo.`, action: 'lamp', cta: 'Encender lámpara' }
  if (s.minute > 20 * 60 && s.light > 22) return { severity: 'warn', text: 'Exceso de luz acumulada: hojas con bordes quemados. Baja intensidad.' }
  return { severity: 'ok', text: 'Todo dentro de banda. La mejor decisión ahora es no tocar nada.' }
}

export function tick(input: GardenState): GardenState {
  let s = { ...input }
  const prevStage = stageOf(s.growth)
  s.minute += 30
  if (s.minute >= 24 * 60) {
    s.minute = 0
    s.day += 1
    s.light = 0
    s = addLog(s, `Día ${s.day}. Salud ${Math.round(s.health)}%, crecimiento ${Math.round(s.growth)}%.`, 'info')
  }

  const daylight = s.minute > 8 * 60 && s.minute < 20 * 60
  if (daylight) s.light += 0.28
  if (s.lampOn) s.light += 0.22
  s.light = round(clamp(s.light, 0, 40))

  s.ph = round(clamp(s.ph + (6.45 - s.ph) * 0.012 + (Math.random() - 0.5) * 0.026, 4.2, 8))
  if (s.ec > 2.3) s.ph -= 0.005
  s.ec = round(clamp(s.ec - 0.014 + (s.reservoir < 30 ? 0.012 : 0), 0.15, 3.6))
  s.waterTemp = round(clamp(s.waterTemp + (21.4 + (s.lampOn ? 1.4 : 0) - s.waterTemp) * 0.035 + (Math.random() - 0.5) * 0.06, 12, 34))
  s.humidity = round(clamp(s.humidity + (61 + (s.lampOn ? 4 : -3) - s.humidity) * 0.03 + (Math.random() - 0.5) * 0.8, 35, 92))
  s.reservoir = round(clamp(s.reservoir - 0.11 - (s.lampOn ? 0.04 : 0), 0, 100))

  const [phLo, phHi] = BANDS.ph
  const [ecLo, ecHi] = BANDS.ec
  const [tLo, tHi] = BANDS.waterTemp
  let penalty = 0
  if (s.ph < phLo) penalty += (phLo - s.ph) * 22
  if (s.ph > phHi) penalty += (s.ph - phHi) * 22
  if (s.ec < ecLo) penalty += (ecLo - s.ec) * 14
  if (s.ec > ecHi) penalty += (s.ec - ecHi) * 14
  if (s.waterTemp < tLo) penalty += (tLo - s.waterTemp) * 3
  if (s.waterTemp > tHi) penalty += (s.waterTemp - tHi) * 5
  if (s.humidity > 82) penalty += 0.6
  if (s.reservoir < 15) penalty += 1.2

  s.health = round(clamp(s.health + 0.7 - Math.min(2.6, penalty)), 1)
  s.growth = round(clamp(s.growth + 0.52 * (s.health / 100)), 1)
  const nextStage = stageOf(s.growth)
  if (nextStage > prevStage) {
    s = addDiary(s, STAGES[nextStage].note)
  }

  const autoAct = (st: GardenState, action: Action): GardenState => {
    const next = applyAction(st, action)
    // Nutrientes y fotoperiodo se dosifican a diario: no ensuciamos el registro.
    if (action === 'nutrients' || action === 'lamp') {
      return { ...next, log: next.log.slice(1) }
    }
    // El pH se corrige a menudo; solo dejamos una traza cada 4 horas simuladas.
    if (action === 'phUp' || action === 'phDown') {
      const lastPh = st.log.find((l) => l.text.includes('Corrección de pH'))
      const now = st.day * 1440 + st.minute
      const before = lastPh ? lastPh.day * 1440 + lastPh.minute : -1e9
      if (now - before < 240) return { ...next, log: next.log.slice(1) }
    }
    if (next.log[0]) next.log[0] = { ...next.log[0], text: `[auto] ${next.log[0].text}` }
    return next
  }

  if (s.auto) {
    if (s.reservoir < 45) s = autoAct(s, 'water')
    if (s.ph < 5.75) s = autoAct(s, 'phUp')
    else if (s.ph > 6.25) s = autoAct(s, 'phDown')
    if (s.ec < 1.65) s = autoAct(s, 'nutrients')
    else if (s.ec > 2.35) s = autoAct(s, 'refresh')
    // fotoperiodo automático 07:00–21:00
    const shouldBeOn = s.minute >= 7 * 60 && s.minute < 21 * 60
    if (s.lampOn !== shouldBeOn) s = autoAct(s, 'lamp')
  }

  // Perturbaciones ocasionales: el jardín no es un acuario.
  const roll = Math.random()
  if (roll < 0.004) {
    s = { ...s, waterTemp: round(Math.min(31, s.waterTemp + 3)) }
    s = addLog(s, 'Ola de calor: el agua sube 3 °C.', 'warn')
  } else if (roll < 0.008) {
    s = { ...s, ph: round(Math.min(8, s.ph + 0.55)) }
    s = addLog(s, 'Pico de pH: dosificación manual mal medida.', 'warn')
  } else if (roll < 0.012) {
    s = { ...s, reservoir: round(Math.max(0, s.reservoir - 12)) }
    s = addLog(s, 'Fuga lenta: el depósito pierde 12%.', 'warn')
  }

  if (s.health < 45 && Math.random() < 0.08) {
    s = addLog(s, 'Hojas inferiores amarilleando: revisa pH y oxígeno en la solución.', 'warn')
  }

  return s
}

export function addDiary(s: GardenState, note: string): GardenState {
  const entry: DiaryEntry = {
    id: uid(),
    day: s.day,
    minute: s.minute,
    health: s.health,
    growth: s.growth,
    note: note.trim() || STAGES[stageOf(s.growth)].note,
  }
  return addLog({ ...s, diary: [entry, ...s.diary].slice(0, 60) }, 'Entrada añadida al diario de crecimiento.', 'info')
}

export const band = (value: number, [lo, hi]: [number, number]): Severity => {
  if (value < lo * 0.94 || value > hi * 1.06) return 'alert'
  if (value < lo || value > hi) return 'warn'
  return 'ok'
}
