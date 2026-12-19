// Alarmas de /api/alarms y /api/alarms/activas (ISA-18.2): funciones puras de la vista y de los contadores.
import { prioridadAlarma, ORDEN_PRIO, type PrioAlarma } from './prioridadAlarma'

export interface Ack { user: string; ts: number }
// pendiente: pide reconocimiento y nadie lo dio (sin comunicación nunca lo pide)
export interface Alarm { device: string; type: string; text: string; start: number; end: number | null; ack?: Ack | null; pendiente?: boolean }
export type Variante = 'sin-reconocer' | 'reconocida' | 'normalizada'

const TYPE_LABEL: Record<string, string> = {
  FALLA: 'Falla', DISPARO: 'Disparo', BLOQUEO: 'Bloqueado', ALARMA_EQUIPO: 'Alarma del equipo', CORRIENTE_ALTA: 'Corriente alta',
  TEMP_ALTA: 'Temperatura alta', POTENCIA_ALTA: 'Potencia alta', ERRORES_COMM: 'Errores de comunicación', SIN_COMUNICACION: 'Sin comunicación',
}
// ALARMA_<n>: punto de alarma de reconectador/regulador
export const tipoLabel = (t: string) => TYPE_LABEL[t] || (t.startsWith('ALARMA_') ? 'Alarma del equipo' : t)
export const PRIO_TXT: Record<PrioAlarma, string> = { alta: 'Alta', media: 'Media', baja: 'Baja', invalido: 'Sin comunicación' }

// relleno = activa sin reconocer, contorno = reconocida (o ya no lo pide), punteado = normalizada sin reconocer
export const variante = (a: Alarm): Variante => !a.pendiente ? 'reconocida' : a.end === null ? 'sin-reconocer' : 'normalizada'
const ESTADO_TXT: Record<Variante, string> = { 'sin-reconocer': 'Sin reconocer', reconocida: 'Reconocida', normalizada: 'Normalizada sin reconocer' }

// Columna «Reconocimiento»: quién y cuándo, o qué falta
export const reconocimiento = (a: Alarm, hora: (ms: number) => string) =>
  a.ack ? `Reconocida por ${a.ack.user}, ${hora(a.ack.ts)}` : a.pendiente ? ESTADO_TXT[variante(a)] : '—'

// alta → media y sin comunicación → baja; dentro de cada una, la más nueva primero
export const ordenarActivas = (as: Alarm[]) =>
  [...as].sort((a, b) => ORDEN_PRIO[prioridadAlarma(a.type)] - ORDEN_PRIO[prioridadAlarma(b.type)] || b.start - a.start)

export type Conteo = Record<PrioAlarma, number>
// Solo las vigentes: una normalizada sin reconocer ya no es un problema en planta
export function conteoActivas(as: Alarm[]): Conteo {
  const c: Conteo = { alta: 0, media: 0, invalido: 0, baja: 0 }
  for (const a of as) if (a.end === null) c[prioridadAlarma(a.type)]++
  return c
}
