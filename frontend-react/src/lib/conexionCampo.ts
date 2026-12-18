// Estado de conexión de un equipo de campo (reconectador, regulador, generador). Puro.
import type { CampoState } from '../types'

export type ConexionCampo = 'esperando' | 'licencia' | 'fuera-servicio' | 'en-linea' | 'sin-enlace' | 'sin-comunicacion'

export function conexionCampo(st: CampoState | undefined): ConexionCampo {
  if (!st) return 'esperando'
  if (st.license === 'excedido') return 'licencia'
  if (st.fueraServicio) return 'fuera-servicio'
  if (st.online) return 'en-linea'
  return st.sinEnlace ? 'sin-enlace' : 'sin-comunicacion'
}
