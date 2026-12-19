import { memo, useEffect, useState } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { SkeletonBloque } from './ui/skeleton'
import { useDrivesStore } from '../store/drives'
import { apiJson } from '@/lib/api'
import { num, reservadas } from '@/lib/medidor'
import { colorMagnitud } from '@/lib/paleta'
import type { ArchivoTarifas } from '@/views/config/tarifas'

const LIVE = import.meta.env.VITE_DATA_MODE === 'live'
const REFRESCO_MS = 5 * 60_000
const DIA_MS = 864e5
const hora = (ts: number) => new Date(ts).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
const MONO = { fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: 'hsl(var(--muted-foreground))' }
type Punto = { ts: number; kw: number }

// Demo sin backend: bloques de 15 min alrededor de la potencia actual
const demo = (kw: number): Punto[] => {
  const fin = Math.floor(Date.now() / 9e5) * 9e5
  return Array.from({ length: 96 }, (_, i) => ({ ts: fin - (96 - i) * 9e5, kw: Math.round(kw * (0.85 + 0.15 * Math.sin(i / 11))) }))
}

// Demanda de las últimas 24 h (potencia media en bloques de 15 min) contra la potencia reservada de la tarifa
export default memo(function DemandaMedidor({ name }: { name: string }) {
  const [puntos, setPuntos] = useState<Punto[] | null>(() => LIVE ? null : demo((useDrivesStore.getState().meters.get(name)?.power ?? 0) / 1000))
  const [limites, setLimites] = useState<{ texto: string; kw: number }[]>(() => LIVE ? [] : [{ texto: 'reservada', kw: 1500 }])
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!LIVE) return
    let vivo = true
    const traer = () => apiJson<{ demand?: { _time: string; name: string; kw: number }[]; demandSec: number }>('/reports/series', { method: 'POST', body: JSON.stringify({ from: '-24h', windowSec: 900, tipos: ['demanda'] }) })
      .then(s => {
        if (!vivo) return
        // el bloque en curso es parcial: no es la demanda que se factura
        setPuntos((s.demand ?? []).filter(r => r.name === name).map(r => ({ ts: Date.parse(r._time), kw: r.kw })).filter(p => p.ts + s.demandSec * 1000 <= Date.now()))
        setError(false)
      })
      .catch(() => { if (vivo) setError(true) })
    traer()
    // sin tarifas cargadas (o si no se pueden leer) el gráfico va sin la línea
    apiJson<ArchivoTarifas>('/tarifas').then(a => { if (vivo) setLimites(reservadas(a, name, new Date().toLocaleDateString('en-CA'))) }).catch(() => {})
    const id = setInterval(traer, REFRESCO_MS)
    return () => { vivo = false; clearInterval(id) }
  }, [name])

  const max = puntos?.reduce<Punto | null>((m, p) => !m || p.kw > m.kw ? p : m, null)
  const techo = Math.max(max?.kw ?? 0, ...limites.map(l => l.kw)) * 1.15
  return (
    <section aria-labelledby="t-demanda" className="flex flex-1 flex-col gap-2">
      <header className="flex flex-wrap items-baseline gap-x-3">
        <h2 id="t-demanda" className="text-lg font-semibold">Demanda, últimas 24 h</h2>
        {max && <span className="text-xs text-muted-foreground">máxima <span className="font-mono text-foreground">{num(max.kw)} kW</span> a las {hora(max.ts)}</span>}
      </header>
      {puntos === null ? (error ? <div className="text-sm text-muted-foreground">No se pudo leer la demanda</div> : <SkeletonBloque className="h-40" />)
        : !puntos.length ? <div className="text-sm text-muted-foreground">Sin datos en las últimas 24 h</div>
        : <div className="relative min-h-44 flex-1" role="img" aria-label={`Demanda de las últimas 24 horas, máxima ${num(max!.kw)} kW a las ${hora(max!.ts)}${limites.map(l => `, ${l.texto} ${num(l.kw)} kW`).join('')}`}>
          <div className="absolute inset-0"><ResponsiveContainer width="100%" height="100%">
            <LineChart data={puntos} margin={{ top: 6, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
              <XAxis dataKey="ts" type="number" scale="time" domain={[Date.now() - DIA_MS, 'dataMax']} tickFormatter={hora} tick={MONO} minTickGap={40} stroke="hsl(var(--border))" tickLine={false} height={20} />
              <YAxis tick={MONO} axisLine={false} tickLine={false} width={44} domain={[0, techo]} tickFormatter={(v: number) => num(v)} />
              <Tooltip labelFormatter={v => hora(Number(v))} formatter={v => [`${num(Number(v))} kW`, 'Demanda']} contentStyle={{ fontSize: 11, borderRadius: 2, padding: '6px 8px', background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', color: 'hsl(var(--popover-foreground))' }} itemStyle={{ color: 'inherit', padding: 0 }} />
              {limites.map(l => <ReferenceLine key={l.texto} y={l.kw} stroke="hsl(var(--foreground))" strokeWidth={1.5} strokeDasharray="8 5"
                label={{ value: `${l.texto} ${num(l.kw)} kW`, position: 'insideBottomRight', fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />)}
              <Line dataKey="kw" stroke={colorMagnitud('potencia')} strokeWidth={2} dot={false} isAnimationActive={false} type="stepAfter" />
            </LineChart>
          </ResponsiveContainer></div>
        </div>}
    </section>
  )
})
