/** Resumen de la sesión en texto plano: se descarga, no se sube a ningún sitio. */

import type { SessionState } from './store'

export type Milestone = { at: number; text: string }

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds))
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`
}

export function buildSummaryText(
  state: SessionState,
  elapsedSeconds: number,
  milestones: Milestone[],
  now: Date = new Date(),
): string {
  const dateFmt = new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeStyle: 'short' })
  const timeFmt = new Intl.DateTimeFormat('es-ES', { timeStyle: 'short' })
  const started = state.startedAt !== null ? timeFmt.format(new Date(state.startedAt)) : '—'
  const total = state.counts.pulso + state.counts.voz + state.counts.jardin

  const lines = [
    '18.minutos · capítulo 03 · Híbridos bio-digitales',
    'Resumen de la sesión de 18 minutos',
    '',
    `Generado: ${dateFmt.format(now)}`,
    `Empezó: ${started}`,
    `Tiempo activo: ${formatClock(elapsedSeconds)} de 18:00`,
    '',
    'Lo que has hecho en esta sesión',
    `· Mediciones de pulso: ${state.counts.pulso}`,
    `· Perfiles de voz: ${state.counts.voz}`,
    `· Días de jardín: ${state.counts.jardin}`,
    `· Total de gestos medidos: ${total}`,
    '',
    'Hitos',
    ...milestones.map(
      (m) => `· ${String(m.at / 60).padStart(2, '0')}′ ${elapsedSeconds >= m.at ? 'alcanzado' : 'pendiente'}`,
    ),
    '',
    'Este resumen se ha generado en tu navegador. No hay cuentas, ni servidor, ni telemetría:',
    'los datos no han salido del dispositivo.',
    'https://18minutos.urukais.com',
  ]

  return `${lines.join('\n')}\n`
}

export function summaryFileName(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`
  return `18minutos-sesion-${stamp}.txt`
}
