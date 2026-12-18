import { colorDe } from './contexto'
import type { CtxUnifilar } from './contexto'

const Linea = ({ stroke, dash }: { stroke: string; dash?: string }) => (
  <svg width="22" height="6" aria-hidden="true"><line x1="0" y1="3" x2="22" y2="3" stroke={stroke} strokeWidth="3" strokeDasharray={dash} /></svg>
)

// Leyenda siempre visible: los colores de línea siguen el esquema del archivo (portal o ANSI)
export default function Leyenda({ colores }: { colores: CtxUnifilar['colores'] }) {
  return (
    <ul aria-label="Leyenda" className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <li className="inline-flex items-center gap-1.5"><Linea {...colorDe('energizado', colores)} />Energizado</li>
      <li className="inline-flex items-center gap-1.5"><Linea {...colorDe('sinTension', colores)} />Sin tensión</li>
      <li className="inline-flex items-center gap-1.5"><Linea {...colorDe('desconocido', colores)} />Sin comunicación</li>
      <li className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-[2px] bg-foreground" />Cerrado / en marcha</li>
      <li className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-[2px] border-2 border-foreground" />Abierto / parado</li>
    </ul>
  )
}
