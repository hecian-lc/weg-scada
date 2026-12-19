import { useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useDrivesStore, isStale } from '../store/drives'
import { useConfigStore } from '../store/config'
import EncabezadoDetalle from '../components/EncabezadoDetalle'
import DemandaMedidor from '../components/DemandaMedidor'
import VerEnUnifilar from '../components/unifilar/VerEnUnifilar'
import { Estado, SimboloEstado } from '../components/SimboloEstado'
import FormaOnda, { PanelFasores, thdTension } from './FormaOnda'
import { useDailyStats } from '@/lib/useDailyEnergy'
import { useNow } from '@/lib/useNow'
import { desbalance, num, variablesMedidor, type VariableMedidor } from '@/lib/medidor'
import type { Meter, WaveformData } from '../types'

const PANEL = 'border bg-card px-4 py-3 flex flex-col gap-2 min-w-0'
const TITULO = 'text-lg font-semibold'
const hora = (t: string | number) => new Date(t).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
const ND = () => <span className="hlc-texto-invalido">N/D</span>

// Con key: al pasar de un medidor a otro no queda la lectura del anterior
export default function MedidorDetalle() {
  const { name = '' } = useParams()
  return <Detalle key={name} name={name} />
}

function Detalle({ name }: { name: string }) {
  const m = useDrivesStore(s => s.meters.get(name))
  const config = useConfigStore(s => s.config)
  const now = useNow()
  const hoy = useDailyStats([], useMemo(() => m ? [m] : [], [m])).get(name)
  const [onda, setOnda] = useState<WaveformData | null>(null)
  const refOnda = useRef<HTMLDivElement>(null)
  const cfg = config?.meters?.find(c => c.name === name)
  const conOnda = cfg?.type === 'PM8000' || cfg?.type === 'PM7400'

  if (!m) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-muted-foreground">
        <div>No se encontró el medidor «{name}».</div>
        <Link to="/equipos?tab=medidores" className="text-sm underline">Volver a Equipos</Link>
      </div>
    )
  }

  const vivo = m.online && !isStale(m._ts, now, m.pollMs)
  const plano = config?.plainGauges?.[name]
  const thdV = vivo && onda ? thdTension(onda) : null
  const variables: VariableMedidor[] = [
    ...variablesMedidor(m, vivo, cfg?.regs?.reactive != null, cfg?.ui?.zones, k => plano?.['*'] === true || plano?.[k] === true),
    { k: 'thdv', label: 'THD de tensión', valor: thdV ? num(Math.max(...thdV), 1) : null, unidad: '%', nota: thdV && onda ? `leído ${hora(onda.ts)}` : '' },
    { k: 'energia', label: 'Energía hoy', valor: hoy ? num(hoy.energyKwh) : null, unidad: 'kWh', nota: 'desde 00:00' },
  ]
  const fuera = variables.filter(v => v.fuera).sort((a, b) => (a.fuera!.prio === 'alta' ? 0 : 1) - (b.fuera!.prio === 'alta' ? 0 : 1))
  const enlaces = 'hlc-btn hlc-btn--secundario max-md:[--alto:44px]'

  return (
    <div className="flex flex-col gap-2">
      <EncabezadoDetalle grupo="Medidores" a="/equipos?tab=medidores" nombre={cfg?.ui?.title || config?.meterNames?.[name] || name}
        datos={[cfg?.type ?? m.type, cfg?.site, cfg && `id ${cfg.unitId}`]}
        estado={m.license === 'excedido' ? <span className="border px-2 py-0.5 text-xs font-semibold text-muted-foreground">Fuera de licencia</span>
          : !vivo ? <Estado prioridad="invalido" className="text-xs font-semibold">{m.sinEnlace ? `Sin enlace (${m.sinEnlace})` : 'Sin comunicación'}</Estado>
          : fuera.map(v => <Estado key={v.k} prioridad={v.fuera!.prio} className="border px-1 py-0.5 text-xs font-semibold">{v.label} {v.fuera!.lado} el rango</Estado>)}
        acciones={<>
          <VerEnUnifilar equipo={name} boton />
          {conOnda && <button type="button" className={enlaces} onClick={() => refOnda.current?.scrollIntoView({ block: 'start' })}>Forma de onda</button>}
          <Link to="/historicos?grupo=medidores" className={enlaces}>Abrir en Tendencias</Link>
        </>} />

      <dl className="grid grid-cols-2 gap-px border bg-border md:grid-cols-4 xl:grid-cols-8">
        {variables.map(v => (
          <div key={v.k} className="flex flex-col gap-1.5 bg-card px-4 py-3.5">
            <dt className="text-xs text-muted-foreground">{v.label}</dt>
            <dd className={`flex items-center gap-1.5 whitespace-nowrap font-mono text-2xl leading-tight tabular-nums ${v.fuera ? 'font-bold' : 'font-semibold'}`}>
              {v.fuera && <span className="hlc-estado"><SimboloEstado prioridad={v.fuera.prio} /></span>}
              {v.valor ?? <ND />}{v.valor !== null && v.unidad && <small className="font-sans text-xs font-medium text-muted-foreground">{v.unidad}</small>}
            </dd>
            <dd className="min-h-4 text-[11px] text-muted-foreground">{v.nota}</dd>
          </div>
        ))}
      </dl>

      <div className="grid items-stretch gap-2 md:grid-cols-2 xl:grid-cols-[340px_minmax(0,1fr)_340px]">
        <section aria-labelledby="t-fasores" className={PANEL}>
          <h2 id="t-fasores" className={TITULO}>Fasores</h2>
          {!conOnda ? <p className="text-sm text-muted-foreground">Este modelo de medidor no entrega los ángulos.</p>
            : onda ? <PanelFasores data={onda} /> : <p className="text-sm text-muted-foreground">Se dibujan con la lectura de la forma de onda.</p>}
        </section>
        <div className={`${PANEL} max-xl:order-last max-xl:md:col-span-2`}>
          <PorFase m={m} vivo={vivo} thdV={thdV} />
          <DemandaMedidor name={name} />
        </div>
        <section aria-labelledby="t-energia" className={PANEL}>
          <h2 id="t-energia" className={TITULO}>Energía</h2>
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 text-[13px]">
            {([
              ['Activa hoy', hoy && `${num(hoy.energyKwh)} kWh`],
              ['Potencia máxima hoy', hoy?.maxPowerKw != null && `${num(hoy.maxPowerKw)} kW`],
              ['Demanda máxima hoy', hoy?.demandaMax && `${num(hoy.demandaMax.kw)} kW · ${hora(hoy.demandaMax.from)}`],
              ['Contador del medidor', hoy?.contadorKwh != null && `${num(hoy.contadorKwh)} kWh`],
            ] as [string, string | false | null | undefined][]).map(([r, v]) => (
              <div key={r} className="contents">
                <dt className="text-muted-foreground">{r}</dt>
                <dd className="text-right font-mono tabular-nums">{v || <ND />}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <div ref={refOnda}>
        {conOnda ? <FormaOnda meter={name} onDatos={setOnda} />
          : <div className="border bg-card px-4 py-6 text-sm text-muted-foreground">Este modelo de medidor no entrega forma de onda.</div>}
      </div>
    </div>
  )
}

// Valores por fase que el medidor informa; el desbalance solo donde tiene sentido (no en los THD)
function PorFase({ m, vivo, thdV }: { m: Meter; vivo: boolean; thdV: number[] | null }) {
  const filas = ([
    ['Tensión kV', [m.voltageAB, m.voltageBC, m.voltageCA], 1000, 2, true],
    ['Corriente A', [m.currentA, m.currentB, m.currentC], 1, 1, true],
    ['Potencia kW', [m.powerA, m.powerB, m.powerC], 1000, 1, true],
    ['THD-I %', [m.thdIA, m.thdIB, m.thdIC], 1, 1, false],
  ] as [string, (number | null | undefined)[], number, number, boolean][]).filter(([, v]) => v.every(x => x != null))
  const celda = 'border-b py-1.5 text-right font-mono tabular-nums'
  return (
    <section aria-labelledby="t-fase">
      <h2 id="t-fase" className={`${TITULO} mb-2`}>Por fase</h2>
      {!filas.length && !thdV ? <p className="text-sm text-muted-foreground">El medidor no informa valores por fase.</p> : (
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <td className="border-b" />
              {['L1', 'L2', 'L3', 'Desbalance'].map(t => <th key={t} scope="col" className="border-b pb-1.5 text-right font-medium">{t}</th>)}
            </tr>
          </thead>
          <tbody>
            {filas.map(([r, v, div, d, conDesb]) => {
              const desb = conDesb && vivo ? desbalance(v) : null
              return (
                <tr key={r}>
                  <th scope="row" className="border-b py-1.5 text-left font-normal text-muted-foreground">{r}</th>
                  {v.map((x, i) => <td key={i} className={celda}>{vivo ? num(x! / div, d) : <ND />}</td>)}
                  <td className={celda}>{desb != null ? `${num(desb, 1)} %` : '—'}</td>
                </tr>
              )
            })}
            {thdV?.length === 3 && (
              <tr>
                <th scope="row" className="border-b py-1.5 text-left font-normal text-muted-foreground">THD-V %</th>
                {thdV.map((x, i) => <td key={i} className={celda}>{num(x, 1)}</td>)}
                <td className={celda}>—</td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </section>
  )
}
