import { useCallback, useMemo } from 'react'
import { useDrivesStore } from '../../store/drives'
import { useConfigStore } from '../../store/config'
import { useLicense } from '../../store/license'
import { calcularKpis, medidorPrincipal, nombreMedidor } from '@/lib/kpis'
import { useDatosDashboard, type GadgetProps } from './GadgetMarco'

export default function Indicadores({ opciones }: GadgetProps<{ ocultos: string[] }>) {
  const { driveList, meterList, daily } = useDatosDashboard()
  const config = useConfigStore(s => s.config)
  const flowmeters = useDrivesStore(s => s.flowmeters)
  const listo = useDrivesStore(s => s.listo)
  const hasCaudales = useLicense(s => s.hasModule('caudales'))

  const energyOf = useCallback((name: string) => daily.get(name)?.energyKwh, [daily])

  // Balance / pérdida: principal − Σ seleccionados (potencia en vivo + energía hoy)
  const loss = config?.lossMeter
  const lossData = useMemo(() => {
    if (!loss?.main) return null
    const byName = new Map(meterList.map(m => [m.name, m]))
    const main = byName.get(loss.main)
    if (!main) return null
    const subNames = loss.subtract || []
    const subPowerW = subNames.reduce((s, n) => s + ((byName.get(n)?.power) || 0), 0)
    return {
      powerKw: ((main.power || 0) - subPowerW) / 1000,
      energyKwh: (energyOf(loss.main) ?? 0) - subNames.reduce((s, n) => s + (energyOf(n) ?? 0), 0),
      mainName: nombreMedidor(config, main.name),
      subLabels: subNames.map(n => (byName.has(n) ? nombreMedidor(config, n) : n)),
    }
  }, [loss, meterList, energyOf, config])

  // Medidor de referencia de los KPIs: el principal configurado (→ primero online → primero)
  const hero = medidorPrincipal(meterList, config?.primaryMeter)
  const kpis = calcularKpis({ driveList, flowmeters, config, hasCaudales, hero, energiaHero: hero ? energyOf(hero.name) : undefined, lossData })
    .filter(k => !opciones.ocultos.includes(k.id))
  if (kpis.length === 0) return null

  return (
    // Angosto: hasta 4 por fila (2 en el celular); ancho: todos en una
    <section aria-label="Indicadores de planta" className="@container h-full">
      <div className="grid h-full grid-cols-[repeat(auto-fit,minmax(max(150px,25%-1px),1fr))] gap-px bg-border @6xl:grid-cols-[repeat(auto-fit,minmax(120px,1fr))]">
      {kpis.map(k => (
        <div key={k.label} className="flex min-w-0 flex-col justify-center gap-1 bg-card px-3.5 py-2 md:@max-6xl:gap-0.5 md:@max-6xl:py-0.5 max-md:last:odd:col-span-2" title={k.title ?? k.label}>
          <span className="truncate text-xs text-muted-foreground md:@max-6xl:leading-tight">{k.label}</span>
          <span className="whitespace-nowrap font-mono text-[22px] font-semibold leading-none md:@max-6xl:text-base md:@max-6xl:leading-none tabular-nums">{listo ? k.value : '—'} <span className="font-sans text-[13px] font-medium text-muted-foreground">{k.unit}</span></span>
        </div>
      ))}
      </div>
    </section>
  )
}
