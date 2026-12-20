import { memo } from 'react'
import { Card } from './ui/card'
import { Badge } from './ui/badge'
import { SinEnlaceBadge } from './SinEnlaceBadge'
import HalfGauge from './HalfGauge'
import type { Meter } from '../types'
import { Zap, CheckCircle, PowerOff, WifiOff, TrendingUp } from 'lucide-react'
import { isStale } from '../store/drives'
import { useNow } from '@/lib/useNow'
import { useConfigStore } from '../store/config'
import VerEnUnifilar from './unifilar/VerEnUnifilar'
import { ZONAS_MEDIDOR } from '@/lib/medidor'
import { IconoMedidor } from './IconosEquipo'

interface Props {
  m: Meter
  zones?: Record<string, any>
  meterName?: string
  energyKwh?: number
  maxPowerKw?: number   // potencia máxima alcanzada en el día (kW)
}

export default memo(function PM8000Card({ m, zones, meterName, energyKwh, maxPowerKw }: Props) {
  const z = zones ?? {}
  const now = useNow()
  const stale = m.online && isStale(m._ts, now, m.pollMs)
  const plainMap = useConfigStore(s => s.config?.plainGauges?.[m.name])
  const pl = (k: string) => plainMap?.['*'] === true || plainMap?.[k] === true

  const { voltage: v, current: i, power: p, pf: f } = { ...ZONAS_MEDIDOR, ...z }

  const title = meterName || m.name

  // Inductivo (i) / capacitivo (c) según el signo de la reactiva (Q).
  // Q > 0 = inductivo (atraso), Q < 0 = capacitivo (adelanto). Sin dato → sin etiqueta.
  const pfSuffix = m.reactive == null || m.reactive === 0 ? '' : (m.reactive > 0 ? 'i' : 'c')

  const gauges = [
    { key: 'voltage', value: (m.voltage || 0) / 1000, label: 'Tensión L-L', unit: 'kV', ...v, decimals: 2 },
    { key: 'current', value: m.current || 0,          label: 'Corriente',   unit: 'A',  ...i },
    { key: 'power',   value: (m.power || 0) / 1000,   label: 'Potencia',    unit: 'kW', ...p },
    { key: 'pf',      value: m.pf || 0,               label: 'Factor Pot.', unit: '',   ...f, decimals: 2, bipolar: true, suffix: pfSuffix }
  ]

  const estado = m.license === 'excedido' ? (
    <Badge variant="secondary" className="gap-1 px-3 py-1 text-xs font-bold"><PowerOff className="h-3 w-3" /> FUERA DE LICENCIA</Badge>
  ) : stale ? (
    <Badge variant="secondary" className="gap-1 px-3 py-1 text-xs font-bold"><WifiOff className="h-3 w-3" /> SIN COMUNICACIÓN</Badge>
  ) : m.online ? (
    <Badge variant="outline" className="gap-1 px-3 py-1 text-xs font-bold"><CheckCircle className="h-3 w-3" /> EN LÍNEA</Badge>
  ) : m.sinEnlace ? <SinEnlaceBadge name={m.sinEnlace} /> : (
    <Badge variant="secondary" className="gap-1 px-3 py-1 text-xs font-bold"><PowerOff className="h-3 w-3" /> OFFLINE</Badge>
  )
  const cuerpo = m.online ? (
    <div className="grid grid-cols-2 gap-x-5 gap-y-3 p-4">
      {gauges.map(({ key: gk, ...g }) => <HalfGauge key={gk} {...g} stale={stale} plain={pl(gk)} />)}
    </div>
  ) : (
    <div className="flex-1 flex flex-col items-center justify-center py-8 text-muted-foreground">
      <PowerOff className="h-9 w-9 mx-auto mb-1 opacity-50" />
      <div className="text-sm">{m.sinEnlace ? 'Sin enlace' : 'Sin comunicación'}</div>
    </div>
  )

  return (
    <Card className="h-full flex flex-col" style={m.online && !stale ? undefined : { borderColor: 'var(--st-com)', borderStyle: 'dashed' }}>
      {/* Cabecera de alto fijo: renglón 1 nombre + estado, renglón 2 datos del día.
          Nada se reacomoda con el largo del nombre ni cuando cambian los valores. */}
      <div className="p-4 pb-2 space-y-1">
        <div className="flex items-center gap-2 min-w-0">
          <IconoMedidor className="h-5 w-5 text-muted-foreground shrink-0" />
          <span className="font-bold text-base leading-tight min-w-0" title={title}>{title}</span>
          <VerEnUnifilar equipo={m.name} />
          <Badge variant="secondary" className="shrink-0">{m.type || 'PM8000'}</Badge>
          <span className="ml-auto shrink-0">
            {estado}
          </span>
        </div>
        <div className="flex items-center gap-3 h-5 overflow-hidden whitespace-nowrap text-xs font-semibold text-muted-foreground font-mono tabular-nums">
          <span className="flex items-center gap-1" title="Potencia máxima alcanzada hoy (desde 00:00)">
            <TrendingUp className="h-3 w-3" />{m.online && typeof maxPowerKw === 'number' ? (Math.abs(maxPowerKw) >= 100 ? maxPowerKw.toFixed(0) : maxPowerKw.toFixed(1)) : '—'} kW máx
          </span>
          <span className="flex items-center gap-1" title="Energía acumulada de hoy (desde 00:00, igual que el Reporte Diario)">
            <Zap className="h-3 w-3" />{typeof energyKwh === 'number' ? (energyKwh >= 100 ? energyKwh.toFixed(0) : energyKwh.toFixed(1)) : '—'} kWh hoy
          </span>
          <span>{m.online && m.frequency ? m.frequency.toFixed(2) : '—'} Hz</span>
        </div>
      </div>
      <div className="border-b" />
      {cuerpo}
    </Card>
  )
})
