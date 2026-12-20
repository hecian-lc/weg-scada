import { useMemo } from 'react'
import TrendChart from '../TrendChart'
import { useDrivesStore } from '../../store/drives'
import { useConfigStore } from '../../store/config'
import { useSeriesVentana, usarBuffer, windowSecDe, EN_VIVO, type DatosVentana } from '@/lib/useSeriesVentana'
import { sumarRetenido, type P } from '@/lib/sumarSeries'
import { aLps, UNIDAD_CAUDAL } from '@/lib/flow'
import { colorMagnitud } from '@/lib/paleta'
import { ultimoValor } from '@/lib/stale'
import { num } from '@/lib/medidor'
import { desdeTxt } from '@/lib/duracion'
import { resumenSerie } from '@/lib/chico'
import { useNow } from '@/lib/useNow'
import Chico from './Chico'
import type { GadgetProps } from './GadgetMarco'

type Magnitud = 'potencia' | 'caudal'
// Lo que dibuja cada magnitud (potencia de bombas; caudal de caudalímetros y de bombas con caudal manual)
const TIPOS_POTENCIA = ['bombas']
const TIPOS_CAUDAL = ['bombas', 'caudal']
type Series = Record<string, P[]>

// Filas de InfluxDB → series por equipo del campo pedido
function deFilas(filas: DatosVentana['drives'], campo: string, prefijo = '', filtro?: (n: string) => boolean): Series {
  const out: Series = {}
  for (const r of filas || []) {
    const v = r[campo]
    if (typeof v !== 'number' || isNaN(v) || (filtro && !filtro(r.name))) continue
    ;(out[prefijo + r.name] ??= []).push({ ts: new Date(r._time).getTime(), v })
  }
  return out
}

// Buffer en memoria → series por equipo del campo pedido, desde `desde`
function deBuffer<T extends { ts: number }>(m: Map<string, T[]>, campo: (p: T) => number | undefined, desde: number, prefijo = '', filtro?: (n: string) => boolean): Series {
  return Object.fromEntries([...m].filter(([n]) => !filtro || filtro(n)).map(([n, pts]) =>
    [prefijo + n, pts.flatMap(p => { const v = campo(p); return p.ts >= desde && typeof v === 'number' ? [{ ts: p.ts, v }] : [] })]))
}

// Potencia total de los motores (kW) o caudal total (L/s: caudalímetros + bombas con caudal manual)
export default function Tendencia({ opciones, chico }: GadgetProps<{ magnitud: Magnitud; ventanaH: 1 | 6 | 24 }>) {
  const { magnitud, ventanaH } = opciones
  const { datos: influx, fallo } = useSeriesVentana(ventanaH, magnitud === 'potencia' ? TIPOS_POTENCIA : TIPOS_CAUDAL)
  const driveHistory = useDrivesStore(s => s.driveHistory)
  const flowHistory = useDrivesStore(s => s.flowHistory)
  const devices = useConfigStore(s => s.config?.devices)
  const manuales = useMemo(() => new Set((devices ?? []).filter(x => x.caudal?.modo === 'manual').map(x => x.name)), [devices])

  const deInflux = useMemo(() => influx && (magnitud === 'potencia' ? deFilas(influx.drives, 'power')
    : { ...deFilas(influx.flows, 'flow', 'F:'), ...deFilas(influx.drives, 'flow', '', n => manuales.has(n)) }), [influx, magnitud, manuales])
  // Sin InfluxDB (modo no live, o Influx caído sin datos previos): buffer en memoria. Con Influx o mientras
  // carga no se usa (gráfico vacío) y así tampoco se recalcula con cada dato en vivo.
  const buffer = usarBuffer(EN_VIVO, fallo, !!deInflux)
  const bufDrives = buffer ? driveHistory : null
  const bufFlows = buffer ? flowHistory : null
  const deMemoria = useMemo(() => {
    if (!bufDrives || !bufFlows) return null
    const desde = Date.now() - ventanaH * 3600_000
    return magnitud === 'potencia' ? deBuffer(bufDrives, p => p.power, desde)
      : { ...deBuffer(bufFlows, p => p.flow, desde, 'F:'), ...deBuffer(bufDrives, p => p.flow, desde, '', n => manuales.has(n)) }
  }, [bufDrives, bufFlows, magnitud, ventanaH, manuales])

  // Una serie sin puntos nuevos deja de sumar: 2 ventanas de Influx, o 15 s en el buffer
  const vence = deInflux ? 2 * windowSecDe(ventanaH) * 1000 : 15_000
  const data = useMemo(() => sumarRetenido(deInflux ?? deMemoria ?? {}, vence).map(p => ({ ts: p.ts, v: magnitud === 'caudal' ? aLps(p.v) : p.v })),
    [deInflux, deMemoria, magnitud, vence])

  const unit = magnitud === 'potencia' ? 'kW' : UNIDAD_CAUDAL
  const label = magnitud === 'potencia' ? 'Potencia total' : 'Caudal total'
  const dec = magnitud === 'caudal' ? 1 : 0
  const ahora = useNow(15_000)
  // El buffer en memoria guarda unos pocos minutos: no es la ventana elegida
  const periodo = buffer ? 'últimos minutos' : ventanaH === 1 ? 'última hora' : `últimas ${ventanaH} h`
  const v = ultimoValor(data, 'v', ahora)  // sin datos todavía (o ninguno fresco): N/D
  const res = useMemo(() => resumenSerie(data), [data])  // del período elegido
  const marca = useMemo(() => res && res.max.v > res.min
    ? { ...res.max, texto: `Máx. ${num(res.max.v, dec)} · ${desdeTxt(res.max.ts)}` } : undefined, [res, dec])
  if (chico) return <Chico valor={v === null ? null : num(v, dec)} unidad={unit} nota={{ texto: res ? `Máx. ${num(res.max.v, dec)} ${unit} · ${periodo}` : 'Sin datos' }} />
  return (
    <div className="@container h-full">
      <div className="flex h-full flex-col gap-2 @lg:flex-row @lg:gap-5">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 @lg:w-40 @lg:flex-col @lg:items-start @lg:justify-center">
          <span className={`whitespace-nowrap font-mono text-[34px] font-semibold leading-none tabular-nums @max-lg:text-[26px] ${v === null ? 'hlc-texto-invalido' : ''}`}>
            {v === null ? 'N/D' : num(v, dec)}{v !== null && <span className="ml-1.5 font-sans text-sm font-medium text-muted-foreground">{unit}</span>}
          </span>
          {res && (
            <dl className="flex gap-x-3 text-[13px] leading-snug @lg:grid @lg:grid-cols-[auto_1fr]">
              {([['Máx.', res.max.v], ['Media', res.media], ['Mín.', res.min]] as const).map(([t, x]) => (
                <div key={t} className="@lg:contents"><dt className="text-muted-foreground @max-lg:text-xs">{t}</dt><dd className="font-mono font-medium tabular-nums">{num(x, dec)}</dd></div>
              ))}
            </dl>
          )}
        </div>
        <div className="min-h-0 min-w-0 flex-1">
          <TrendChart title={`${label} (${unit}) · ${periodo}`} gadget={`${unit} · ${periodo}`} data={data} unit={unit} height={220} yDomain={['auto', 'auto']}
            decimals={dec} series={[{ key: 'v', label, color: colorMagnitud(magnitud) }]} leyenda={false} marca={marca} />
        </div>
      </div>
    </div>
  )
}
