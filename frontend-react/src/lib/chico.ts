// Versión chica de los gadgets: conteos y la nota de abajo (lo anormal primero; si no hay, un dato). Puro.
import type { Prioridad } from '@/components/SimboloEstado'
import type { CampoState, Drive, Meter } from '../types'
import { driveHasAnyAlarm } from '../store/drives'
import { estadoGen } from './generador'
import { isStale } from './stale'
import type { VariableMedidor } from './medidor'

export type Nota = { texto: string; prioridad?: Prioridad }
const n0 = (v: number) => v.toLocaleString('es-AR', { maximumFractionDigits: 0 })

// Casos en orden de gravedad: se nombran todos los que hay, con el símbolo del primero
export function notaAnormal(casos: [number, string, Prioridad][]): Nota | null {
  const hay = casos.filter(([n]) => n > 0)
  return hay.length ? { texto: hay.map(([n, t]) => `${n} ${t}`).join(' · '), prioridad: hay[0][2] } : null
}

// En marcha sobre el total, sin las que están fuera de servicio
export function resumenBombas(ds: Drive[], ahora: number) {
  const enServicio = ds.filter(d => !d.fueraServicio)
  const leidas = enServicio.filter(d => d.license !== 'excedido')
  const vivas = leidas.filter(d => d.online && !isStale(d._ts, ahora, d.pollMs))
  return {
    marcha: enServicio.filter(d => d.online && d.running).length, total: enServicio.length,
    nota: notaAnormal([
      [vivas.filter(d => d.hasFault).length, 'en falla', 'alta'],
      [leidas.length - vivas.length, 'sin comunicación', 'invalido'],
      [vivas.filter(d => !d.hasFault && driveHasAnyAlarm(d)).length, 'con alarma', 'baja'],
    ]) ?? { texto: `${n0(vivas.reduce((t, d) => t + (d.power || 0), 0))} kW` },
  }
}

export function resumenGeneradores(sts: (CampoState | undefined)[]) {
  const es = sts.map(st => ({ id: estadoGen(st).id, kw: st?.valores?.kw, licencia: st?.license === 'excedido' })).filter(e => e.id !== 'fuera_servicio')
  const cuantos = (...ids: string[]) => es.filter(e => !e.licencia && ids.includes(e.id)).length
  const enCarga = es.filter(e => e.id === 'carga')
  return {
    // sin mirar las alarmas: con una advertencia o una falla puede seguir girando
    marcha: sts.filter(st => st && ['carga', 'marcha'].includes(estadoGen({ ...st, alarmas: {} }).id)).length, total: es.length,
    nota: notaAnormal([[cuantos('falla'), 'en falla', 'alta'], [cuantos('sin_com'), 'sin comunicación', 'invalido'], [cuantos('advertencia'), 'con advertencia', 'baja']])
      ?? { texto: enCarga.length ? `${n0(enCarga.reduce((t, e) => t + (Number(e.kw) || 0), 0))} kW entregando` : 'Sin carga' },
  }
}

// «alta», «baja» o «bajo» (el factor de potencia es masculino) de una variable fuera de rango
export const ladoFuera = (v: VariableMedidor): string => (v.fuera?.lado === 'sobre' ? 'alta' : v.k === 'pf' ? 'bajo' : 'baja')

// Medidor: sin comunicación (y desde cuándo, si se sabe) > variable fuera de rango, la más grave > máxima del día
export function notaMedidor(m: Meter, vivo: boolean, vars: VariableMedidor[], maxKw: number | null | undefined, desde: string | null): Nota | null {
  if (m.license === 'excedido') return { texto: 'Fuera de licencia' }
  if (!vivo) return { texto: `${m.sinEnlace ? `Sin enlace (${m.sinEnlace})` : 'Sin comunicación'}${desde ? ` desde ${desde}` : ''}`, prioridad: 'invalido' }
  const fuera = vars.filter(v => v.fuera), v = fuera.find(x => x.fuera!.prio === 'alta') ?? fuera[0]
  if (v) return { texto: `${v.label} ${ladoFuera(v)}: ${v.valor}${v.unidad ? ` ${v.unidad}` : ''}`, prioridad: v.fuera!.prio }
  return maxKw != null ? { texto: `Máx. hoy ${n0(maxKw)} kW` } : null
}

// Máxima (con su momento), media y mínima de una serie; null sin puntos
export function resumenSerie(ps: { ts: number; v: number }[]): { max: { ts: number; v: number }; min: number; media: number } | null {
  if (!ps.length) return null
  let max = ps[0], min = ps[0].v, suma = 0
  for (const p of ps) { if (p.v > max.v) max = p; if (p.v < min) min = p.v; suma += p.v }
  return { max, min, media: suma / ps.length }
}
