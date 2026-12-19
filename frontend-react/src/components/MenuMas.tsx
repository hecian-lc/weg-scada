import type { ReactNode } from 'react'
import { useId } from 'react'
import { ChevronDown, Check } from 'lucide-react'
import { useMenu } from '../lib/useMenu'
import { cn } from '@/lib/utils'

export type ItemMas = { key: string; label: ReactNode; n?: number }

// «Más ▾» del celular (canvas MovilPantallas): lo que no entra en la barra. El botón se marca como activo si la
// vista actual está en el menú (claseBoton recibe ese estado); el ítem actual lleva tilde y aria-current.
export default function MenuMas({ items, activa, onElegir, claseBoton, etiqueta }: {
  items: ItemMas[]; activa: string | null; onElegir: (key: string) => void
  claseBoton: (activo: boolean) => string; etiqueta: string
}) {
  const { abierto, setAbierto, boton, menu, teclaMenu, teclaBoton, elegir } = useMenu()
  const id = useId()
  const actual = items.find(i => i.key === activa)
  return (
    <div className="relative shrink-0 md:hidden">
      <button ref={boton} type="button" aria-haspopup="menu" aria-expanded={abierto} aria-controls={abierto ? id : undefined}
        onClick={() => setAbierto(a => !a)} onKeyDown={teclaBoton}
        className={cn(claseBoton(!!actual), 'gap-1')}>
        Más{actual && <span className="sr-only"> (actual: {actual.label})</span>}<ChevronDown aria-hidden className="h-3.5 w-3.5" strokeWidth={2.5} />
      </button>
      {abierto && (
        <div ref={menu} id={id} role="menu" aria-label={etiqueta} onKeyDown={teclaMenu}
          className="hlc-menu absolute right-0 top-[calc(100%+4px)] z-30 w-56">
          {items.map(i => (
            <button key={i.key} type="button" role="menuitem" aria-current={i.key === activa ? 'page' : undefined}
              onClick={elegir(() => onElegir(i.key))} className={cn('hlc-menu__item', i.key === activa && 'font-semibold')}>
              {i.key === activa ? <Check aria-hidden /> : <span aria-hidden className="w-4" />}
              {i.label}
              {i.n != null && <span className="segmentado-n ml-auto">{i.n}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
