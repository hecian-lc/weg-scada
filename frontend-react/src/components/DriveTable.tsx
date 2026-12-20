import { MarcoTabla } from '@/components/ui/marco-tabla'
import { memo } from 'react'
import { Link } from 'react-router'
import type { Drive } from '../types'
import type { GaugeZone } from '../lib/gaugeDefaults'
import { resolveZone } from '../lib/gaugeDefaults'
import { isStale } from '../store/drives'
import { useConfigStore } from '../store/config'
import { useNow } from '@/lib/useNow'
import { fmt } from '@/lib/utils'
import { barra } from './HalfGauge'
import { estado, RotuloMotor } from './MotorStrip'

// Variables de proceso de todos los motores en una tabla densa. Normal = gris;
// la celda se pinta solo si el valor sale de zona (mismas zonas que las barras).
export default memo(function DriveTable({ drives, gaugeZones }: { drives: Drive[]; gaugeZones: Record<string, Record<string, Partial<GaugeZone>>> }) {
  const now = useNow()
  const sp = useConfigStore(s => s.config?.alarmSetpoints)
  const th = 'font-medium px-3 py-2 border-b max-xl:px-2'
  const filas = drives.map(d => {
    const stale = d.online && isStale(d._ts, now, d.pollMs)
    const cfw = d.type !== 'SSW900'
    // parado o en falla los ceros son esperables: solo se evalúa en marcha
    const live = d.online && !stale && d.running
    const nivel = (k: 'corriente' | 'tension' | 'velocidad' | 'frecuencia', v: number) =>
      live ? barra({ value: v, ...resolveZone(d.type, k, gaugeZones?.[d.name]?.[k]) }).nivel : 'ok'
    const temp = cfw ? d.igbtTemp : d.scrTemp
    const tempHigh = ({ ...(sp?.defaults?.[d.type] ?? {}), ...(sp?.overrides?.[d.name] ?? {}) } as Record<string, number>).tempHigh ?? 90
    const tNivel: Nivel = !(d.online && !stale) ? 'ok' : temp >= tempHigh ? 'bad' : temp >= tempHigh * 0.85 ? 'warn' : 'ok'
    return { d, e: estado(d, stale), stale, cfw, off: !d.online, nivel, temp, tNivel }
  })
  return (
    <section aria-labelledby="t-proc" className="bg-card border">
      <header className="flex items-center gap-3 px-3 py-2 border-b flex-wrap">
        <h2 id="t-proc" className="text-xs font-bold tracking-widest">VARIABLES DE PROCESO</h2>
        <span className="text-[11px] text-muted-foreground">Valores fuera de rango resaltados · gris = normal</span>
      </header>
      {/* Celular: una ficha por bomba (potencia, estado en dos piezas y tres variables); la tabla queda para md+ */}
      <ul className="md:hidden flex flex-col">
        {filas.map(({ d, e, stale, off, nivel, temp, tNivel }) => (
          <li key={d.name} className={`border-b border-border/60 last:border-b-0 ${d.fueraServicio ? 'opacity-50' : ''}`}>
            <Link to={`/motor/${encodeURIComponent(d.name)}`} className="flex flex-col gap-2 p-3 text-foreground">
              <span className="flex items-baseline gap-2">
                <span className="font-titulo text-lg font-semibold">{d.displayName || d.name}</span>
                <span className="font-mono text-[11px] text-muted-foreground">{d.type}</span>
                <span className="ml-auto font-mono text-xl font-semibold tabular-nums">{off ? <span className="hlc-texto-invalido">N/D</span> : fmt(d.power, 1)}<small className="ml-1 font-sans text-xs text-muted-foreground">kW</small></span>
              </span>
              <RotuloMotor d={d} e={e} stale={stale} />
              <span className="grid grid-cols-3 gap-1.5 text-xs text-muted-foreground">
                <Ficha r="Corriente A" v={off ? null : fmt(d.current, 1)} nivel={nivel('corriente', d.current)} />
                <Ficha r="Tensión V" v={off ? null : fmt(d.outputVoltage, 0)} nivel={nivel('tension', d.outputVoltage)} />
                <Ficha r="Temp. °C" v={off ? null : fmt(temp, 1)} nivel={tNivel} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <MarcoTabla className="hidden md:block">
        <table className="w-full min-w-[900px] table-fixed border-collapse text-[13px]">
          <thead>
            <tr className="text-[11px] xl:tracking-wider text-muted-foreground text-right">
              <th scope="col" className={`${th} text-left w-[150px]`}>EQUIPO</th>
              <th scope="col" className={`${th} text-left w-[170px]`}>ESTADO</th>
              <th scope="col" className={th}>VELOC. rpm</th>
              <th scope="col" className={th}>CORRIENTE A</th>
              <th scope="col" className={th}>TENSIÓN V</th>
              <th scope="col" className={th}>FREC. Hz</th>
              <th scope="col" className={th}>POTENCIA kW</th>
              <th scope="col" className={th}>TORQUE %</th>
              <th scope="col" className={th}>TEMP. °C</th>
              <th scope="col" className={th}>BUS DC V</th>
            </tr>
          </thead>
          <tbody className="font-mono text-right tabular-nums">
            {filas.map(({ d, e, stale, cfw, off, nivel, temp, tNivel }) => (
                <tr key={d.name} className={`border-b border-border/60 ${d.fueraServicio ? 'opacity-50' : ''}`}>
                  <th scope="row" className="text-left px-3 py-1.5 font-sans font-semibold whitespace-nowrap">
                    <Link to={`/motor/${encodeURIComponent(d.name)}`} className="text-foreground hover:underline">
                      {d.displayName || d.name}
                    </Link> <span className="text-[10px] font-normal text-muted-foreground">{d.type}</span>
                  </th>
                  <td className="text-left px-3 py-1.5">
                    <RotuloMotor d={d} e={e} stale={stale} />
                  </td>
                  <Celda v={!cfw ? '—' : off ? null : fmt(d.motorSpeed, 0)} nivel={cfw ? nivel('velocidad', d.motorSpeed) : 'ok'} />
                  <Celda v={off ? null : fmt(d.current, 1)} nivel={nivel('corriente', d.current)} />
                  <Celda v={off ? null : fmt(d.outputVoltage, 0)} nivel={nivel('tension', d.outputVoltage)} />
                  <Celda v={!cfw ? '—' : off ? null : fmt(d.frequency, 1)} nivel={cfw ? nivel('frecuencia', d.frequency) : 'ok'} />
                  <Celda v={off ? null : fmt(d.power, 1)} nivel="ok" />
                  <Celda v={!cfw ? '—' : off ? null : fmt(d.torque || 0, 1)} nivel="ok" />
                  <Celda v={off ? null : fmt(temp, 1)} nivel={tNivel} />
                  <Celda v={!cfw ? '—' : off ? null : fmt(d.dcLink || 0, 0)} nivel="ok" />
                </tr>
            ))}
          </tbody>
        </table>
      </MarcoTabla>
    </section>
  )
})

type Nivel = 'ok' | 'warn' | 'bad'

// v null = sin comunicación: «N/D» en celeste (el «—» queda para lo que el equipo no mide)
function Valor({ v, nivel }: { v: string | null; nivel: Nivel }) {
  if (v == null) return <span className="px-1 hlc-texto-invalido">N/D</span>
  const bg = nivel === 'bad' ? 'var(--p1)' : nivel === 'warn' ? 'var(--p3)' : undefined
  return <span className="px-1" style={bg ? { background: bg, color: nivel === 'bad' ? 'var(--p1-fg)' : 'var(--p3-fg)' } : undefined}>{v}</span>
}

function Celda(p: { v: string | null; nivel: Nivel }) {
  return <td className="px-3 py-1.5"><Valor {...p} /></td>
}

function Ficha({ r, ...p }: { r: string; v: string | null; nivel: Nivel }) {
  return <span>{r}<span className="block -mx-1 font-mono text-[15px] font-semibold tabular-nums text-foreground"><Valor {...p} /></span></span>
}
