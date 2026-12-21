import { useMemo, useState, type ReactNode } from 'react'
import { useConfigStore } from '../../store/config'
import { SimboloEstado, type Prioridad } from '../SimboloEstado'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../ui/select'
import { useDrivesStore } from '../../store/drives'
import VerEnUnifilar from '../unifilar/VerEnUnifilar'
import type { Meter } from '../../types'
import { ladoFuera, notaMedidor } from '@/lib/chico'
import { desdeTxt } from '@/lib/duracion'
import { num, variablesMedidor, type VariableMedidor } from '@/lib/medidor'
import { colorMagnitud } from '@/lib/paleta'
import { isStale } from '@/lib/stale'
import { useNow } from '@/lib/useNow'
import { EN_VIVO, usarBuffer, useSeriesVentana } from '@/lib/useSeriesVentana'
import { useVigentes } from './Alarmas'
import Chico, { Linea } from './Chico'
import { Encabezado, useDatosDashboard, type GadgetProps } from './GadgetMarco'
import { medidorPrincipal, nombreMedidor } from '@/lib/kpis'

// Medición de un medidor. La elección rápida en la tarjeta es local y no se guarda;
// el medidor guardado es la opción `medidor` (null = principal de config).
export default function Medidor({ opciones, chico }: GadgetProps<{ medidor: string | null }>) {
  const { meterList, daily } = useDatosDashboard()
  const config = useConfigStore(s => s.config)
  const [elegido, setElegido] = useState<string | null>(null)
  const primary = config?.primaryMeter

  // elegido en la tarjeta → guardado en el gadget → principal de config → primero online → primero
  const hero = medidorPrincipal(meterList, elegido, opciones.medidor, primary)
  // Selector: el principal configurado primero, el resto en su orden
  const opcionesSel = useMemo(() => {
    const p = primary ? meterList.find(m => m.name === primary) : undefined
    return p ? [p, ...meterList.filter(m => m.name !== primary)] : meterList
  }, [meterList, primary])
  if (!hero) return null

  if (chico) return <MedidorChico m={hero} chico={chico} maxKw={daily.get(hero.name)?.maxPowerKw} />
  return <>
    <Encabezado contexto={opcionesSel.length > 1 || opciones.medidor ? undefined : nombreMedidor(config, hero.name)} acciones={<>
      <VerEnUnifilar equipo={hero.name} />
      {opcionesSel.length > 1 && (
        <Select value={hero.name} onValueChange={setElegido}>
          <SelectTrigger aria-label="Medidor" className="h-7 max-w-[min(230px,45cqw)] text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            {opcionesSel.map(m => <SelectItem key={m.name} value={m.name}>{nombreMedidor(config, m.name)}{m.online ? '' : ' (sin com.)'}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
    </>} />
    <MedidorCompleto m={hero} energyKwh={daily.get(hero.name)?.energyKwh} maxKw={daily.get(hero.name)?.maxPowerKw} />
  </>
}

// Variables con su rango y la nota (sin comunicación > fuera de rango > máxima del día)
function useLectura(m: Meter, maxKw?: number | null) {
  const zonas = useConfigStore(s => s.config?.meters?.find(c => c.name === m.name)?.ui?.zones)
  const plano = useConfigStore(s => s.config?.plainGauges?.[m.name])
  const desde = useVigentes().find(a => a.device === m.name && a.type === 'SIN_COMUNICACION')?.start
  const ahora = useNow()
  const vivo = m.online && m.license !== 'excedido' && !isStale(m._ts, ahora, m.pollMs)
  const vars = variablesMedidor(m, vivo, false, zonas, k => plano?.['*'] === true || plano?.[k] === true)
  return { vivo, vars, potencia: vars.find(v => v.k === 'power')!, nota: notaMedidor(m, vivo, vars, maxKw, desde ? desdeTxt(desde) : null) }
}

// Potencia ahora y lo más grave del medidor; en dos filas, la forma de la última hora
function MedidorChico({ m, chico, maxKw }: { m: Meter; chico: 1 | 2; maxKw?: number | null }) {
  const { potencia, nota } = useLectura(m, maxKw)
  return (
    <Chico valor={potencia.valor} unidad="kW" nota={nota}>
      {chico === 2 && <UltimaHora medidor={m.name} />}
    </Chico>
  )
}

// La potencia en grande con su última hora, las demás variables al lado y los valores por fase abajo.
// Con dos filas de alto no entran ni las fases ni el rango de lo que está normal (por eso la consulta por alto).
const BAJO = '[@container_(max-height:240px)]:hidden'
function MedidorCompleto({ m, energyKwh, maxKw }: { m: Meter; energyKwh?: number; maxKw?: number | null }) {
  const { vivo, vars, potencia, nota } = useLectura(m)
  const hoy = [maxKw != null && `Máx. hoy ${num(maxKw)} kW`, energyKwh != null && `${num(energyKwh)} kWh hoy`].filter(Boolean).join(' · ')
  return (
    <div className="@container h-full md:[container-type:size]">
      <div className="flex min-h-full flex-col gap-2">
        <div className="grid flex-1 gap-x-6 gap-y-3 @sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="text-[13px] leading-tight text-muted-foreground">{potencia.label}</span>
            <span className={`whitespace-nowrap font-mono text-[34px] font-semibold leading-none tabular-nums ${vivo ? '' : 'hlc-texto-invalido'}`}>
              {potencia.valor ?? 'N/D'}{vivo && <span className="ml-1.5 font-sans text-sm font-medium text-muted-foreground">kW</span>}
            </span>
            {!vivo && nota ? <Nota prioridad={nota.prioridad}>{nota.texto}</Nota> : potencia.fuera && <Rango v={potencia} />}
            {hoy && <span className="text-[13px] leading-tight text-muted-foreground">{hoy}</span>}
            {/* absolute: el dibujo ocupa lo que sobra y no estira el panel */}
            <div className="relative min-h-16 flex-1"><div className="absolute inset-0 flex flex-col"><UltimaHora medidor={m.name} pie /></div></div>
          </div>
          <dl className="min-w-0 divide-y self-start">
            {vars.filter(v => v.k !== 'power' && v.k !== 'reactive').map(v => (
              <div key={v.k} className="flex items-center justify-between gap-2 py-1 first:pt-0">
                <dt className="min-w-0 text-[13px] leading-tight">{v.label}<Rango v={v} extra={vivo && v.k === 'pf' && m.reactive ? (m.reactive > 0 ? 'inductivo' : 'capacitivo') : undefined} /></dt>
                <dd className={`whitespace-nowrap font-mono text-lg font-semibold leading-tight tabular-nums ${v.valor === null ? 'hlc-texto-invalido' : ''}`}>
                  {v.valor ?? 'N/D'}{v.valor !== null && v.unidad && <span className="ml-1 font-sans text-xs font-medium text-muted-foreground">{v.unidad}</span>}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        {vivo && <div className={BAJO}><PorFase m={m} /></div>}
      </div>
    </div>
  )
}

function Nota({ prioridad, children }: { prioridad?: Prioridad; children: ReactNode }) {
  return <span className="hlc-estado text-[13px] leading-tight">{prioridad && <SimboloEstado prioridad={prioridad} className={prioridad === 'alta' ? 'blink' : ''} />}<span>{children}</span></span>
}

// Rango normal; fuera de él, además el símbolo y para qué lado se fue
function Rango({ v, extra }: { v: VariableMedidor; extra?: string }) {
  const partes = [v.fuera && ladoFuera(v), v.nota, extra].filter(Boolean).join(' · ')
  if (!partes) return null
  const texto = partes[0].toUpperCase() + partes.slice(1)
  return v.fuera ? <span className="mt-0.5 block text-xs font-medium"><Nota prioridad={v.fuera.prio}>{texto}</Nota></span>
    : <span className={`mt-0.5 block text-xs text-muted-foreground ${BAJO}`}>{texto}</span>
}

// Solo las magnitudes que el medidor informa en las tres fases
function PorFase({ m }: { m: Meter }) {
  const filas = ([
    ['Tensión kV', [m.voltageAB, m.voltageBC, m.voltageCA], 1000, 2],
    ['Corriente A', [m.currentA, m.currentB, m.currentC], 1, 1],
    ['THD-I %', [m.thdIA, m.thdIB, m.thdIC], 1, 1],
    ['Potencia kW', [m.powerA, m.powerB, m.powerC], 1000, 1],
  ] as [string, (number | null | undefined)[], number, number][]).filter(([, v]) => v.every(x => x != null))
  if (!filas.length) return null
  return (
    <table className="w-full table-fixed border-collapse border-t text-[13px]">
      <thead>
        <tr className="text-xs text-muted-foreground">
          <th scope="col" className="w-[36%] py-1 text-left font-medium">Por fase</th>
          {['L1', 'L2', 'L3'].map(l => <th key={l} scope="col" className="py-1 text-right font-medium">{l}</th>)}
        </tr>
      </thead>
      <tbody>
        {filas.map(([label, v, div, dec]) => (
          <tr key={label} className="border-t">
            <th scope="row" className="py-1 text-left font-normal">{label}</th>
            {v.map((x, i) => <td key={i} className="text-right font-mono font-medium tabular-nums">{num(x! / div, dec)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const TIPOS = ['medidores']
// `pie`: dice qué tramo es (en la versión chica alcanza el título de la línea)
function UltimaHora({ medidor, pie }: { medidor: string; pie?: boolean }) {
  const { datos, fallo } = useSeriesVentana(1, TIPOS)
  const memoria = useDrivesStore(s => (usarBuffer(EN_VIVO, fallo, !!datos) ? s.meterHistory.get(medidor) : undefined))
  const puntos = useMemo(() => datos
    ? (datos.meters ?? []).flatMap(r => (r.name === medidor && typeof r.power === 'number' ? [{ ts: new Date(r._time).getTime(), v: r.power }] : []))
    : (memoria ?? []).filter(p => p.ts >= Date.now() - 3600_000).map(p => ({ ts: p.ts, v: p.power })), [datos, memoria, medidor])
  const tramo = datos ? 'última hora' : 'últimos minutos'
  return <>
    <Linea puntos={puntos} color={colorMagnitud('potencia')} titulo={`Potencia, ${tramo}`} />
    {pie && puntos.length > 1 && <span className="text-xs text-muted-foreground">{datos ? 'Última hora' : 'Últimos minutos'}</span>}
  </>
}
