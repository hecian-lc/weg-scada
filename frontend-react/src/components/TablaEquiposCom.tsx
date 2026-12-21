import { MarcoTabla } from '@/components/ui/marco-tabla'
import { Estado } from './SimboloEstado'
import { conteoCom, type FilaCom, type GrupoCom } from '@/lib/comunicaciones'
import { fmtDuracion } from '@/lib/duracion'

const TEXTO: Record<Exclude<FilaCom['estado'], 'sin-com'>, string> = {
  'en-linea': 'En línea', esperando: 'Esperando lectura', 'fuera-de-servicio': 'Fuera de servicio', licencia: 'Fuera de licencia',
}

function EstadoCom({ f }: { f: FilaCom }) {
  if (f.estado !== 'sin-com') return <span className={f.estado === 'en-linea' ? '' : 'text-muted-foreground'}>{TEXTO[f.estado]}</span>
  return <Estado prioridad="invalido" tamano="chico"><span className="hlc-texto-invalido">Sin comunicación</span></Estado>
}

const fecha = (ms: number) => new Date(ms).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
const ultimoDato = (f: FilaCom, now: number) => f.ultimo != null ? `hace ${now - f.ultimo < 60_000 ? `${Math.max(0, Math.round((now - f.ultimo) / 1000))} s` : fmtDuracion(now - f.ultimo)}`
  : f.desde != null ? `desde ${fecha(f.desde)}` : f.estado === 'sin-com' ? 'N/D' : '—'

// Todos los equipos por tipo: por dónde se llega, estado, último dato y lecturas fallidas seguidas
export default function TablaEquiposCom({ grupos, now }: { grupos: GrupoCom[]; now: number }) {
  const cuenta = (g: GrupoCom) => { const c = conteoCom(g.filas); return `${c.enLinea} de ${c.total}` }
  const th = 'whitespace-nowrap border-b px-2 py-2 text-left text-xs font-medium text-muted-foreground first:pl-4'
  const td = 'border-b px-2 py-1.5 first:pl-4'
  const nota = (f: FilaCom) => f.nota && <span className="block text-[11px] font-normal text-muted-foreground">{f.nota}</span>
  return (
    <>
      <MarcoTabla className="hidden md:block"><table className="w-full border-collapse text-[13px]">
        <thead><tr>{['Equipo', 'Tipo', 'Vía', 'Estado', 'Último dato'].map(h => <th key={h} scope="col" className={th}>{h}</th>)}<th scope="col" className={th} title="Lecturas fallidas seguidas">Errores</th></tr></thead>
        {grupos.map(g => (
          <tbody key={g.titulo}>
            <tr><th colSpan={6} scope="rowgroup" className="border-b px-4 pt-2.5 pb-1 text-left font-titulo text-sm font-semibold text-muted-foreground">{g.titulo} <span className="font-mono text-[11px] font-medium">{cuenta(g)}</span></th></tr>
            {g.filas.map(f => (
              <tr key={f.name} className={f.estado === 'sin-com' ? 'font-semibold' : ''}>
                <td className={td} title={f.label !== f.name ? `ID: ${f.name}` : undefined}>{f.label}</td>
                <td className={`${td} text-muted-foreground`}>{f.modelo}</td>
                <td className={`${td} font-mono text-xs`}>{f.via}</td>
                <td className={`${td} whitespace-nowrap`}><EstadoCom f={f} />{nota(f)}</td>
                <td className={`${td} whitespace-nowrap font-mono text-xs ${f.estado === 'sin-com' ? 'hlc-texto-invalido' : ''}`}>{ultimoDato(f, now)}</td>
                <td className={`${td} font-mono text-xs`}>{f.errores ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table></MarcoTabla>
      <div className="md:hidden">
        {grupos.map(g => (
          <section key={g.titulo} aria-label={g.titulo}>
            <h3 className="border-b px-4 pt-3 pb-1 text-sm font-semibold text-muted-foreground">{g.titulo} <span className="font-mono text-[11px] font-medium">{cuenta(g)}</span></h3>
            <ul>
              {g.filas.map(f => (
                <li key={f.name} className="border-b px-4 py-2 text-[13px]">
                  <div className="flex items-baseline justify-between gap-3"><span className="font-semibold">{f.label}</span><span className="shrink-0 text-right"><EstadoCom f={f} />{nota(f)}</span></div>
                  <div className="text-xs text-muted-foreground">{f.modelo} · <span className="font-mono">{f.via}</span></div>
                  <div className="text-xs text-muted-foreground">Último dato <span className={`font-mono ${f.estado === 'sin-com' ? 'hlc-texto-invalido' : 'text-foreground'}`}>{ultimoDato(f, now)}</span>{f.errores ? <> · Errores <span className="font-mono text-foreground">{f.errores}</span></> : null}</div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}
