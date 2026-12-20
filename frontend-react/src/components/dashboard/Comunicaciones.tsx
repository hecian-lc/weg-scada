import { Link } from 'react-router'
import { useDrivesStore } from '../../store/drives'
import { useConfigStore } from '../../store/config'
import { Chip } from '../CampoBase'
import { notaAnormal } from '@/lib/chico'
import Chico, { Parte } from './Chico'
import { Encabezado, ENLACE, type GadgetProps } from './GadgetMarco'
import { conteoEnlaces, enlacesVisibles, selComms } from '@/lib/comunicaciones'

// Enlaces de radio y celulares: resumen arriba (siempre se ve, aunque haya un solo enlace) y una fila por enlace
export default function Comunicaciones({ chico }: GadgetProps<Record<string, never>>) {
  const todos = useConfigStore(selComms)
  const comms = useDrivesStore(s => s.comms)
  // Igual que la pestaña Comunicaciones: sin desactivados y un radioenlace una sola vez
  const { visibles: lista } = enlacesVisibles(todos, comms)
  if (!lista.length) return <div className="text-sm text-muted-foreground">No hay enlaces configurados.</div>
  const { total, enLinea, caidos } = conteoEnlaces(lista, comms)
  if (chico) {
    const esperando = total - enLinea - caidos
    const nota = notaAnormal([[caidos, 'sin comunicación', 'invalido']]) ?? { texto: esperando ? `${esperando} esperando lectura` : 'Todos los enlaces responden' }
    return <Chico valor={`${enLinea} / ${total}`} unidad="en línea" nota={nota}>{chico === 2 && <Parte n={enLinea} total={total} />}</Chico>
  }
  return (
    <>
      <Encabezado contexto={`${enLinea} / ${total} en línea`} acciones={<Link to="/comunicaciones" className={ENLACE}>Ver detalle</Link>} />
      <ul className="divide-y">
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
    </>
  )
}
