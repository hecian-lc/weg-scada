import { useConfigStore } from '../../store/config'
import { fmt } from '../CampoBase'
import { medidorPrincipal, nombreMedidor } from '@/lib/kpis'
import { notaMedidor } from '@/lib/chico'
import { isStale } from '@/lib/stale'
import { useNow } from '@/lib/useNow'
import Chico from './Chico'
import { useDatosDashboard, type GadgetProps } from './GadgetMarco'

// Potencia ahora, máxima del día y energía del día de cada medidor. Sin comunicación: N/D (no el último valor).
export default function Demanda({ chico }: GadgetProps<Record<string, never>>) {
  const { meterList, daily } = useDatosDashboard()
  const config = useConfigStore(s => s.config)
  const ahora = useNow()
  if (!meterList.length) return <div className="text-sm text-muted-foreground">No hay medidores configurados.</div>
  // Chico: el medidor principal (el mismo de los indicadores)
  const p = chico ? medidorPrincipal(meterList, config?.primaryMeter) : null
  if (p) {
    const d = daily.get(p.name)
    const hoy = [d?.maxPowerKw != null && `Máx. ${fmt(d.maxPowerKw, 0)} kW`, d?.energyKwh != null && `${fmt(d.energyKwh, 0)} kWh`].filter(Boolean)
    const vivo = p.online && p.license !== 'excedido' && !isStale(p._ts, ahora, p.pollMs)
    return <Chico valor={vivo ? fmt(p.power / 1000, 0) : null} unidad="kW"
      nota={notaMedidor(p, vivo, [], null, null) ?? (hoy.length ? { texto: `Hoy: ${hoy.join(' · ')}` } : null)} />
  }
  const th = 'py-1 text-left font-normal'
  return (
    <table className="w-full table-fixed border-collapse text-[13px]">
      <thead>
        <tr className="text-[11px] tracking-wider text-muted-foreground">
          <th scope="col" className={`${th} w-[40%]`}>MEDIDOR</th>
          <th scope="col" className={`${th} text-right`}>kW</th>
          <th scope="col" className={`${th} text-right`}>kW MÁX. HOY</th>
          <th scope="col" className={`${th} text-right`}>kWh HOY</th>
        </tr>
      </thead>
      <tbody className="font-mono tabular-nums">
        {meterList.map(m => {
          const d = daily.get(m.name)
          return (
            <tr key={m.name} className="border-t">
              <td className="truncate py-1.5 font-sans font-semibold">{nombreMedidor(config, m.name)}</td>
              <td className={`py-1.5 text-right ${m.online ? '' : 'hlc-texto-invalido'}`}>{m.online ? fmt(m.power / 1000, 0) : 'N/D'}</td>
              <td className="py-1.5 text-right">{d?.maxPowerKw != null ? fmt(d.maxPowerKw, 0) : '—'}</td>
              <td className="py-1.5 text-right">{d?.energyKwh != null ? fmt(d.energyKwh, 0) : '—'}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
