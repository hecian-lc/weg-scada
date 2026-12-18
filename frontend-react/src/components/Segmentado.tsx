import type { ReactNode } from 'react'
import MenuMas from './MenuMas'
import { repartirMas } from '@/lib/nav'
import { cn } from '@/lib/utils'

export type ItemSegmentado<K extends string> = { key: K; label: ReactNode; n?: number }

// Control segmentado gris del rediseño (subpestañas y filtros): el elegido va en el color del panel, con la
// cantidad en mono al lado. Botones con aria-pressed dentro de un grupo con nombre.
// fijas: en el celular solo esas quedan a la vista y el resto va a «Más ▾» (como la barra de la app).
export default function Segmentado<K extends string>({ items, valor, onCambio, etiqueta, fijas }: {
  items: ItemSegmentado<K>[]; valor: K; onCambio: (k: K) => void; etiqueta: string; fijas?: K[]
}) {
  const resto = fijas ? repartirMas(items, fijas).resto : []
  return (
    <div role="group" aria-label={etiqueta} className="segmentado">
      {items.map(it => (
        <button key={it.key} type="button" aria-pressed={it.key === valor} onClick={() => onCambio(it.key)}
          className={cn('hlc-sel', resto.includes(it) && 'max-md:hidden')}>
          {it.label}
          {it.n != null && <span className="segmentado-n">{it.n}</span>}
        </button>
      ))}
      {resto.length > 0 && (
        <MenuMas etiqueta={etiqueta} items={resto} activa={valor} onElegir={k => onCambio(k as K)}
          claseBoton={activo => cn('hlc-sel', activo && 'is-sel')} />
      )}
    </div>
  )
}
