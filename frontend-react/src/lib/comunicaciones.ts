// Enlaces de comunicación que se muestran (pestaña Comunicaciones y gadget del Dashboard). Puro.
import type { AppConfig, CampoConfig, CommConfig, CommState } from '../types'
import type { Alarm } from './alarmas'
import { MODELOS_UI } from './compatibles'
import { isStale } from './stale'

const VACIO: CommConfig[] = []
// Selector estable para zustand 5: el mismo arreglo vacío mientras la configuración no llegó
export const selComms = (s: { config: AppConfig | null }): CommConfig[] => s.config?.comms ?? VACIO

// Sin los desactivados; un radioenlace con los dos extremos cargados se ve una vez (el primero de la lista):
// el otro extremo ya aparece como «Remoto». `unido`: extremo oculto → enlace visible.
export function enlacesVisibles(todos: CommConfig[], comms: Map<string, CommState>) {
  const lista = todos.filter(c => c.enabled !== false)
  const remotoDe = new Map<string, string>() // IP del remoto → enlace que lo muestra
  const unido = new Map<string, string>()
  for (const c of lista) {
    const dueno = remotoDe.get(c.ip)
    if (dueno) { unido.set(c.name, dueno); continue }
    const s = comms.get(c.name)
    if (s?.online && s.remotoIp) remotoDe.set(s.remotoIp, c.name)
  }
  return { lista, unido, visibles: lista.filter(c => !unido.has(c.name)) }
}

// Un enlace sin lectura todavía no cuenta ni como en línea ni como caído
export function conteoEnlaces(visibles: CommConfig[], comms: Map<string, CommState>) {
  const estado = visibles.map(c => comms.get(c.name)?.online)
  return { total: visibles.length, enLinea: estado.filter(o => o === true).length, caidos: estado.filter(o => o === false).length }
}

// ── Tabla de equipos (Ajustes → Comunicaciones) ──
export type EstadoCom = 'en-linea' | 'sin-com' | 'esperando' | 'fuera-de-servicio' | 'licencia'
// ultimo: hora del último dato (solo en línea); desde: inicio de la falta de comunicación, si se conoce.
// errores: lecturas fallidas seguidas; el poller solo las cuenta en variadores y arrancadores (null en el resto)
export interface FilaCom { name: string; label: string; modelo: string; via: string; estado: EstadoCom; nota?: string; ultimo: number | null; desde: number | null; errores: number | null }
export interface GrupoCom { titulo: string; filas: FilaCom[] }

type Vivo = { online: boolean; _ts?: number; ts?: number; pollMs?: number; license?: string; sinEnlace?: string; fueraServicio?: boolean; commErrors?: number; displayName?: string }
export interface EstadosVivos { drives: Map<string, Vivo>; meters: Map<string, Vivo>; flowmeters: Map<string, Vivo>; campo: Map<string, Vivo> }

// shortcut: el poller no manda pollMs en los caudalímetros; se toma una vuelta lenta de gateway (límite 30 s) hasta que lo mande
const POLL_MS_SIN_DATO = 10_000

const MODELO_CAMPO = new Map(Object.values(MODELOS_UI).flat().filter(([id]) => id !== 'otro') as [string, string][])

export function gruposCom(cfg: AppConfig, vivos: EstadosVivos, activas: Alarm[], now: number): GrupoCom[] {
  type Eq = { name: string; enabled?: boolean; fueraServicio?: boolean }
  const fila = (c: Eq, s: Vivo | undefined, modelo: string, via: string, label?: string): FilaCom => {
    // Los caudalímetros guardan la hora de llegada en ts; el ts de los de campo es del servidor, por eso va _ts primero
    const ts = s?._ts ?? s?.ts
    const estado: EstadoCom = c.fueraServicio || s?.fueraServicio ? 'fuera-de-servicio' : s?.license === 'excedido' ? 'licencia'
      : !s ? 'esperando' : s.online && !isStale(ts, now, s.pollMs ?? POLL_MS_SIN_DATO) ? 'en-linea' : 'sin-com'
    return {
      name: c.name, label: label || c.name, modelo, via, estado,
      ...(estado === 'sin-com' && s?.sinEnlace ? { nota: s.sinEnlace } : {}),
      ultimo: estado === 'en-linea' ? ts ?? null : null,
      desde: estado !== 'sin-com' ? null : activas.find(a => a.device === c.name && a.type === 'SIN_COMUNICACION' && a.end === null)?.start ?? (s?.online ? ts ?? null : null),
      errores: s?.commErrors ?? null,
    }
  }
  const ver = <T extends Eq>(l: T[] | undefined) => (l ?? []).filter(x => x.enabled !== false)
  const id = (c: { ip: string; unitId?: number }) => `${c.ip} · id ${c.unitId ?? 1}`
  const drives = (tipo: string) => ver(cfg.devices).filter(d => d.type === tipo).map(d => {
    const s = vivos.drives.get(d.name)
    const via = !d.gateway ? id(d) : `${d.gateway} · ${d.slot != null ? `slot ${d.slot}` : `id ${d.unitId}`}`
    return { ip: d.ip, gateway: d.gateway, ...fila(d, s, `WEG ${d.type}`, via, s?.displayName) }
  })
  const campo = (l: CampoConfig[] | undefined) => ver(l).map(c => ({ ip: c.ip, ...fila(c, vivos.campo.get(c.name), MODELO_CAMPO.get(c.modelo) ?? (c.modelo === 'otro' ? 'Mapa propio' : c.modelo),
    c.protocolo === 'dnp3' ? `${c.ip} · DNP3${c.dnp3 ? ` ${c.dnp3.outstation}` : ''}` : id(c)) }))
  const cfw = drives('CFW900'), ssw = drives('SSW900')
  const medidores = ver(cfg.meters).map(m => ({ ip: m.ip, ...fila(m, vivos.meters.get(m.name), `Schneider ${m.type}`, id(m), m.ui?.title || cfg.meterNames?.[m.name]) }))
  const caudalimetros = ver(cfg.flowmeters).map(f => ({ ip: f.ip, ...fila(f, vivos.flowmeters.get(f.name), 'TUF-2000', id(f)) }))
  const [recos, regs, gens] = [campo(cfg.reconectadores), campo(cfg.reguladores), campo(cfg.generadores)]
  const todos: (FilaCom & { ip: string; gateway?: string })[] = [...cfw, ...ssw, ...medidores, ...recos, ...regs, ...gens, ...caudalimetros]
  return [
    // El gateway no informa su estado: está en línea si responde algún equipo suyo (asignado a él o con su misma IP). Si no responde ninguno, no se sabe si es el gateway o el bus
    { titulo: 'Gateways', filas: (cfg.gateways ?? []).map(g => {
      const suyos = todos.filter(f => (f.gateway ? f.gateway === g.name : f.ip === g.ip) && ['en-linea', 'sin-com'].includes(f.estado)), bien = suyos.filter(f => f.estado === 'en-linea')
      return {
        name: g.name, label: g.name, modelo: g.kind === 'adam' ? 'ADAM4572' : 'PLC M241', via: g.ip, desde: null, errores: null,
        estado: bien.length ? 'en-linea' as const : suyos.length ? 'sin-com' as const : 'esperando' as const,
        ...(bien.length ? {} : { nota: suyos.length ? 'no responde ninguno de sus equipos' : 'sin equipos en lectura' }),
        ultimo: bien.length ? Math.max(...bien.map(f => f.ultimo ?? 0)) : null,
      }
    }) },
    { titulo: 'Variadores', filas: cfw },
    { titulo: 'Arrancadores suaves', filas: ssw },
    { titulo: 'Medidores', filas: medidores },
    { titulo: 'Reconectadores', filas: recos },
    { titulo: 'Reguladores de tensión', filas: regs },
    { titulo: 'Generadores', filas: gens },
    { titulo: 'Caudalímetros', filas: caudalimetros },
  ].filter(g => g.filas.length)
}

// Equipos que tendrían que responder (sin los fuera de servicio ni los que la licencia no lee) y cuántos están en línea
export function conteoCom(filas: FilaCom[]) {
  const cuentan = filas.filter(f => f.estado !== 'fuera-de-servicio' && f.estado !== 'licencia')
  return { total: cuentan.length, enLinea: cuentan.filter(f => f.estado === 'en-linea').length }
}
