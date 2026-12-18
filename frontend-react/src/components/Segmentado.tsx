import type { ReactNode } from 'react'

export type ItemSegmentado<K extends string> = { key: K; label: ReactNode; n?: number }

// Control segmentado gris del rediseño (subpestañas y filtros): el elegido va en el color del panel, con la
// cantidad en mono al lado. Botones con aria-pressed dentro de un grupo con nombre.
export default function Segmentado<K extends string>({ items, valor, onCambio, etiqueta }: {
  items: ItemSegmentado<K>[]; valor: K; onCambio: (k: K) => void; etiqueta: string
}) {
  return (
    <div role="group" aria-label={etiqueta} className="segmentado">
      {items.map(it => (
        <button key={it.key} type="button" aria-pressed={it.key === valor} onClick={() => onCambio(it.key)} className="hlc-sel">
          {it.label}
          {it.n != null && <span className="segmentado-n">{it.n}</span>}
        </button>
      ))}
    </div>
  )
}
