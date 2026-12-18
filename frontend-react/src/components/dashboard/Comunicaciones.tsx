import { Link } from 'react-router'
import { useDrivesStore } from '../../store/drives'
import { useConfigStore } from '../../store/config'
import { Chip } from '../CampoBase'
import { enlacesVisibles, selComms } from '@/lib/comunicaciones'

// Enlaces de radio y celulares: resumen arriba (siempre se ve, aunque haya un solo enlace) y una fila por enlace
export default function Comunicaciones() {
  const todos = useConfigStore(selComms)
  const comms = useDrivesStore(s => s.comms)
  // Igual que la pestaña Comunicaciones: sin desactivados y un radioenlace una sola vez
  const { visibles: lista } = enlacesVisibles(todos, comms)
  if (!lista.length) return <div className="text-sm text-muted-foreground">No hay enlaces configurados.</div>
  const caidos = lista.filter(c => comms.get(c.name)?.online === false).length
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2 text-[11px] tracking-widest text-muted-foreground">
        <span className="font-mono">{lista.length - caidos} / {lista.length} EN LÍNEA</span>
        <Link to="/comunicaciones" className="hover:text-foreground hover:underline">VER DETALLE</Link>
      </div>
      <ul className="divide-y border-y">
        {lista.map(c => {
          const s = comms.get(c.name)
          return (
            <li key={c.name} className="flex items-center justify-between gap-2 py-1.5 text-[13px]">
              <span className="min-w-0 truncate">
                <span className="font-semibold">{c.name}</span>
                <span className="ml-2 font-mono text-[11px] text-muted-foreground">{c.tipo === 'airmax' ? 'airMAX' : 'RUT'}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {s?.online && s.signal != null && <span className="font-mono text-xs tabular-nums text-muted-foreground">{s.signal} dBm</span>}
                {!s ? <Chip tono="off">ESPERANDO</Chip> : s.online ? <Chip tono="off">EN LÍNEA</Chip> : <Chip tono="com">SIN COMUNICACIÓN</Chip>}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
