// Detalle de medidor: variables con su rango, desbalance entre fases y potencia reservada (funciones puras)
import { barra } from '@/components/HalfGauge'
import { vigente, type ArchivoTarifas, type Potencia } from '@/views/config/tarifas'
import type { Meter, MeterZone } from '../types'

export const num = (v: number, d = 0) => v.toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d })
const corto = (v: number) => v.toLocaleString('es-AR', { maximumFractionDigits: 2 })

// Zonas de un medidor sin zonas propias (Ajustes → Zonas y límites)
export const ZONAS_MEDIDOR: Record<'voltage' | 'current' | 'power' | 'pf', MeterZone> = {
  voltage: { min: 0, max: 36, redLow: 30, green: 33, yellow: 34.5 },
  current: { min: 0, max: 200, green: 120, yellow: 170 },
  power: { min: 0, max: 2000, green: 1500, yellow: 1800 },
  pf: { min: 0, max: 1, green: 0.85, yellow: 0.95 },
}

// valor null = N/D. fuera: lado por el que se salió del rango y con qué gravedad (alerta → baja, alarma → alta)
export interface VariableMedidor {
  k: string; label: string; valor: string | null; unidad: string; nota: string
  fuera?: { lado: 'bajo' | 'sobre'; prio: 'alta' | 'baja' }
}

// conReactiva: el medidor tiene configurado ese registro (si no, el poller manda 0, que es «sin dato»)
export function variablesMedidor(m: Meter, vivo: boolean, conReactiva: boolean, zonas: Partial<Record<string, MeterZone>> = {}, plano: (k: string) => boolean = () => false): VariableMedidor[] {
  const conZona = (k: keyof typeof ZONAS_MEDIDOR, label: string, v: number, d: number, unidad: string): VariableMedidor => {
    const valor = vivo ? num(v, d) : null
    if (plano(k)) return { k, label, valor, unidad, nota: '' }
    const z = zonas[k] ?? ZONAS_MEDIDOR[k], bipolar = k === 'pf'
    const nivel = barra({ ...z, value: v, bipolar }).nivel
    const bajo = bipolar || (z.redLow !== undefined && v < z.redLow)
    return {
      k, label, valor, unidad, nota: bipolar ? 'normal ≥ 0,85' : `normal ${corto(z.redLow ?? z.min)}–${corto(z.green)}`,
      ...(vivo && nivel !== 'ok' ? { fuera: { lado: bajo ? 'bajo' as const : 'sobre' as const, prio: nivel === 'bad' ? 'alta' as const : 'baja' as const } } : {}),
    }
  }
  const q = vivo && (m.reactive || conReactiva) ? m.reactive ?? null : null
  return [
    conZona('voltage', 'Tensión L-L', (m.voltage || 0) / 1000, 2, 'kV'),
    conZona('current', 'Corriente', m.current || 0, 1, 'A'),
    conZona('power', 'Potencia activa', (m.power || 0) / 1000, 0, 'kW'),
    { k: 'reactive', label: 'Potencia reactiva', valor: q === null ? null : num(q / 1000), unidad: 'kvar', nota: !q ? '' : q > 0 ? 'inductiva' : 'capacitiva' },
    conZona('pf', 'Factor de potencia', Math.max(-1, Math.min(1, m.pf || 0)), 2, ''),
    { k: 'frequency', label: 'Frecuencia', valor: vivo && m.frequency ? num(m.frequency, 2) : null, unidad: 'Hz', nota: '' },
  ]
}

// Desbalance entre fases (NEMA): mayor apartamiento de la media, en % de la media. null si falta una fase o la media es 0
export function desbalance(v: (number | null | undefined)[]): number | null {
  if (v.some(x => x == null || !Number.isFinite(x))) return null
  const n = v as number[], media = n.reduce((a, b) => a + b, 0) / n.length
  return media ? (Math.max(...n.map(x => Math.abs(x - media))) / Math.abs(media)) * 100 : null
}

// Potencia reservada (contratada) de un medidor: la de la tarifa vigente del sitio que lo usa. Sin tarifa, nada.
export function reservadas(a: ArchivoTarifas, medidor: string, hoy: string): { texto: string; kw: number }[] {
  const id = Object.values(a.asignacion ?? {}).find(x => x.medidor === medidor && x.tarifa)?.tarifa
  const t = a.tarifas?.find(x => x.id === id)
  const p: Potencia = t ? vigente(t, hoy)?.potencia ?? null : null
  if (!p) return []
  return (p.modo === 'unica' ? [{ texto: 'reservada', kw: p.reservadaKw }]
    : [{ texto: 'reservada en punta', kw: p.punta.reservadaKw }, { texto: 'reservada fuera de punta', kw: p.fuera.reservadaKw }])
    .filter(r => r.kw > 0)
}
