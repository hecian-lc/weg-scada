import { useLinea } from '../LineaEstados'
import { SkeletonBloque } from '../ui/skeleton'
import { refrescoPropio } from '../TrendChart'
import { useNow } from '@/lib/useNow'

// Verde en marcha, rayado rojo en falla, celeste sin datos o sin comunicación; parado queda en el fondo
const FONDO: Record<string, string> = {
  marcha: 'var(--st-run)', carga: 'var(--st-run)',
  falla: 'repeating-linear-gradient(135deg, var(--p1) 0 4px, transparent 4px 8px)',
  sin_com: 'var(--st-com)', sin_datos: 'var(--st-com)',
}
// 22 h 40 m; desde 1 día, en días
const hm = (h: number) => (h >= 24 ? `${(h / 24).toLocaleString('es-AR', { maximumFractionDigits: 1 })} d` : `${Math.floor(h)} h ${String(Math.floor((h % 1) * 60)).padStart(2, '0')} m`)
const hora = (t: number, conDia: boolean) => new Date(t).toLocaleString('es-AR', conDia ? { day: '2-digit', month: '2-digit' } : { hour: '2-digit', minute: '2-digit', hour12: false })

function Fila({ name, label, ms, periodo }: { name: string; label: string; ms: number; periodo: string }) {
  const { linea, error } = useLinea(name, ms, true, refrescoPropio(ms))
  const pct = (t: number) => (linea ? ((t - linea.desde) / (linea.hasta - linea.desde)) * 100 : 0)
  const enMarcha = linea ? (linea.resumen.marcha ?? 0) + (linea.resumen.carga ?? 0) : 0
  const conDatos = linea && linea.tramos.some(t => t.estado !== 'sin_datos' && t.estado !== 'sin_com')
  return (
    <div className="grid grid-cols-[80px_minmax(0,1fr)_70px] items-center gap-2.5 text-xs">
      <span className="font-semibold leading-tight">{label}</span>
      {error ? <span className="text-muted-foreground">No se pudo armar: {error}</span>
        : !linea ? <SkeletonBloque className="h-3" />
        : (
          <div className="relative h-3 overflow-hidden bg-(--hlc-panel-2)" role="img" aria-label={`${label}: ${conDatos ? `${hm(enMarcha)} en marcha` : 'sin datos'} en las últimas ${periodo}`}>
            {linea.tramos.filter(t => FONDO[t.estado]).map(t => (
              <div key={t.desde} className="absolute inset-y-0" style={{ left: `${pct(t.desde)}%`, width: `max(1px, ${pct(t.hasta) - pct(t.desde)}%)`, background: FONDO[t.estado] }} />
            ))}
          </div>
        )}
      <span className="text-right font-mono tabular-nums text-muted-foreground">{!linea ? '' : conDatos ? hm(enMarcha) : <span className="hlc-texto-invalido">N/D</span>}</span>
    </div>
  )
}

// «Bombas en marcha» en el período de la página: una línea por bomba, con las horas en marcha a la derecha
export default function LineasMarcha({ bombas, ms, periodo }: { bombas: { name: string; label: string }[]; ms: number; periodo: string }) {
  const hasta = useNow(refrescoPropio(ms))  // las marcas del eje corren junto con las líneas
  const marcas = Array.from({ length: 5 }, (_, i) => hasta - ms + (ms * i) / 4)
  return (
    <section aria-labelledby="t-marcha" className="hlc-panel px-3.5 py-3">
      <div className="mb-2.5 flex flex-wrap items-baseline gap-2.5">
        <h2 id="t-marcha" className="text-xs font-bold tracking-widest uppercase">Bombas en marcha</h2>
        <span className="text-xs text-muted-foreground">últimas {periodo} · verde = en marcha, rayado rojo = en falla, celeste = sin datos</span>
      </div>
      <div className="flex flex-col gap-1">
        {bombas.map(b => <Fila key={b.name} {...b} ms={ms} periodo={periodo} />)}
        <div className="grid grid-cols-[80px_minmax(0,1fr)_70px] gap-2.5 font-mono text-[11px] text-muted-foreground">
          <span /><span className="flex justify-between">{marcas.map((t, i) => <span key={t} className={i % 2 ? 'max-md:hidden' : ''}>{hora(t, ms > 864e5)}</span>)}</span><span />
        </div>
      </div>
    </section>
  )
}
