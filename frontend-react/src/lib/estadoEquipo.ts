// Estado de equipo en dos piezas (rediseño 2026-12): qué hace el equipo y, solo si hay algo anormal, la condición.
// En marcha y cerrado van en verde relleno (IEC 60073); parado, listo, abierto y manual, en contorno gris.
// Sin comunicación: «?» celeste con el último estado conocido (nunca en verde, porque no es actual) y desde cuándo.
export type Marcha = 'en-marcha' | 'parado' | 'listo' | 'cerrado' | 'abierto' | 'manual'
export type Condicion = { prio: 'alta' | 'baja' | 'invalido'; texto: string; desde: number | null }
export type EntradaEstado = { online: boolean; marcha: Marcha; falla?: string | null; alarma?: string | null; desde?: number | null }
export type EstadoEquipoT = { pieza: Marcha; relleno: boolean; condicion: Condicion | null }

export const TEXTO_MARCHA: Record<Marcha, string> = {
  'en-marcha': 'En marcha', parado: 'Parado', listo: 'Listo', cerrado: 'Cerrado', abierto: 'Abierto', manual: 'Manual',
}

export function estadoEquipo(e: EntradaEstado): EstadoEquipoT {
  const desde = e.desde ?? null
  if (!e.online) return { pieza: e.marcha, relleno: false, condicion: { prio: 'invalido', texto: 'Sin comunicación', desde } }
  const condicion: Condicion | null = e.falla ? { prio: 'alta', texto: e.falla, desde }
    : e.alarma ? { prio: 'baja', texto: e.alarma, desde } : null
  return { pieza: e.marcha, relleno: e.marcha === 'en-marcha' || e.marcha === 'cerrado', condicion }
}

// Variador (CFW900 / SSW900): stale = el dato es viejo, se trata como sin comunicación
export function estadoDrive(
  d: { online: boolean; running: boolean; ready?: boolean; hasFault: boolean; faultText?: string },
  stale: boolean, alarma?: string | null, desde?: number | null,
): EntradaEstado {
  return {
    online: d.online && !stale,
    marcha: d.running ? 'en-marcha' : d.ready ? 'listo' : 'parado',
    falla: d.hasFault ? d.faultText || 'Falla' : null,
    alarma: alarma ?? null,
    desde,
  }
}
