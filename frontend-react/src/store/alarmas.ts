import { create } from 'zustand'
import { apiJson } from '@/lib/api'
import { ordenarActivas, type Alarm, type Ack } from '@/lib/alarmas'

const MODE = (import.meta.env.VITE_DATA_MODE as string) || 'mock'
const REFRESCO_MS = 10_000

// Alarmas activas de /api/alarms/activas (vigentes y normalizadas sin reconocer), compartidas por la franja
// superior y la vista Alarmas. activas null = todavía no llegó la primera respuesta. error: el último pedido falló
// (se conserva la lista anterior; la franja y el banner pasan al estado en vivo).
interface AlarmasState {
  activas: Alarm[] | null
  error: string | null
  cargar: () => Promise<void>
  reconocer: (a?: Alarm) => Promise<void>
}

let ultimoPedido = 0
export const useAlarmasStore = create<AlarmasState>((set, get) => ({
  activas: null,
  error: null,
  // No lanza: el error queda en el store. Una respuesta más vieja que otra ya pedida se descarta.
  cargar: async () => {
    const pedido = ++ultimoPedido
    try {
      const r = MODE === 'mock' ? { alarms: demoAlarmas() } : await apiJson<{ alarms: Alarm[] }>('/alarms/activas')
      if (pedido === ultimoPedido) set({ activas: ordenarActivas(r.alarms.filter(a => a.end === null || a.pendiente)), error: null })
    } catch (e) {
      if (pedido === ultimoPedido) set({ error: (e as Error).message })
    }
  },
  // Reconoce una (a) o todas las pendientes (sin a) y recarga. Lanza solo si falla el reconocimiento.
  reconocer: async (a) => {
    if (MODE === 'mock') {
      for (const x of a ? [a] : demoAlarmas().filter(x => x.pendiente)) demoAck.set(`${x.device}|${x.type}`, { user: 'demo', ts: Date.now() })
    } else if (a) {
      await apiJson('/alarms/ack', { method: 'POST', body: JSON.stringify({ device: a.device, type: a.type, start: a.start }) })
    } else {
      await apiJson('/alarms/ack-todas', { method: 'POST' })
    }
    await get().cargar()
  },
}))

// Un solo sondeo por pestaña, lo arranca la franja (siempre montada)
let sondeo: ReturnType<typeof setInterval> | null = null
export function sondearAlarmas() {
  const tick = () => { void useAlarmasStore.getState().cargar() }
  if (!sondeo) { tick(); sondeo = setInterval(tick, REFRESCO_MS) }
  return () => { if (sondeo) clearInterval(sondeo); sondeo = null }
}

// Demo sin backend: unas alarmas de muestra; los reconocimientos viven en memoria (por device|type, porque el
// inicio de la muestra se mueve con el reloj)
const demoAck = new Map<string, Ack>()
export function demoAlarmas(): Alarm[] {
  const t = Date.now(), m = 60_000
  const as: Alarm[] = [
    { device: 'SAER 3', type: 'FALLA', text: 'Falla F070: sobrecorriente', start: t - 4 * m, end: null, ack: null, pendiente: true },
    { device: 'SAER 8', type: 'SIN_COMUNICACION', text: 'Sin respuesta Modbus', start: t - 38 * m, end: null, ack: null, pendiente: false },
    { device: 'SAER 2', type: 'TEMP_ALTA', text: 'Temperatura 71 °C', start: t - 12 * m, end: null, ack: null, pendiente: true },
    { device: 'SAER 4', type: 'CORRIENTE_ALTA', text: 'Corriente 598 A', start: t - 55 * m, end: null, ack: { user: 'demo', ts: t - 50 * m }, pendiente: false },
    { device: 'SAER 5', type: 'FALLA', text: 'Falla F033: subtensión', start: t - 3 * 60 * m, end: t - 3 * 60 * m + 214_000, ack: null, pendiente: true },
    { device: 'SAER 1', type: 'CORRIENTE_ALTA', text: 'Corriente 612 A', start: t - 26 * 60 * m, end: t - 25 * 60 * m, ack: { user: 'demo', ts: t - 26 * 60 * m + 2 * m }, pendiente: false },
    { device: 'Reco Sitio Sur', type: 'DISPARO', text: 'Disparo por sobrecorriente fase B', start: t - 50 * 60 * m, end: t - 49 * 60 * m, ack: { user: 'admin', ts: t - 50 * 60 * m + m }, pendiente: false },
  ]
  return as.map(a => {
    const ack = demoAck.get(`${a.device}|${a.type}`)
    return ack && a.pendiente ? { ...a, ack, pendiente: false } : a
  })
}
