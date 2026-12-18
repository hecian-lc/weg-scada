import { useConfigStore } from '../../store/config'
import { fmt } from '../CampoBase'
import { nombreMedidor } from '@/lib/kpis'
import { useDatosDashboard } from './GadgetMarco'

// Potencia ahora, máxima del día y energía del día de cada medidor. Sin comunicación: N/D (no el último valor).
export default function Demanda() {
  const { meterList, daily } = useDatosDashboard()
  const config = useConfigStore(s => s.config)
  if (!meterList.length) return <div className="text-sm text-muted-foreground">No hay medidores configurados.</div>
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
