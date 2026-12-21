import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronDown, ChevronUp, GripVertical, MoveDiagonal2, Settings, X } from 'lucide-react'
import { Button } from '../ui/button'
import { CATALOGO, encastrar, tituloPropio, type ItemGadget, type Tamano } from '@/lib/gadgets'
import { tituloGrafico, useEquipos } from '../GraficoUsuario'
import { usePrefs } from '../../store/prefs'
import { useConfigStore } from '../../store/config'
import { nombreMedidor } from '@/lib/kpis'

// Título de una instancia: el propio; si no, Mis gráficos usa el del gráfico (si ya no existe, el del catálogo),
// la tendencia su magnitud y el medidor su nombre (sin elegir, es el principal)
export function useTituloGadget() {
  const equipos = useEquipos()
  const graficos = usePrefs(s => s.misGraficos)
  const config = useConfigStore(s => s.config)
  return (it: ItemGadget) => {
    const propio = tituloPropio(it.opciones)
    if (propio) return propio
    if (it.tipo === 'tendencia') return it.opciones?.magnitud === 'caudal' ? 'Caudal total' : 'Potencia total'
    if (it.tipo === 'medidor') return it.opciones?.medidor ? nombreMedidor(config, String(it.opciones.medidor)) : 'Medición principal'
    const g = it.tipo === 'misGrafico' ? graficos?.find(x => x.id === it.opciones?.grafico) : undefined
    return g ? tituloGrafico(equipos, g) : CATALOGO[it.tipo].titulo
  }
}

const GAP = 8, FILA = 120
// Flechas sobre el asa de tamaño: ±3 columnas o ±1 fila
const PASO: Record<string, [number, number]> = { ArrowRight: [3, 0], ArrowLeft: [-3, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }

// Asa de la esquina: arrastrar con el puntero encastra a la grilla (columnas del contenedor `data-grilla`);
// con teclado, flechas (con o sin Shift) cambian de a un paso. Respeta el mínimo del tipo.
function AsaTamano({ item, titulo, onTamano }: { item: ItemGadget; titulo: string; onTamano: (t: Tamano) => void }) {
  const { min } = CATALOGO[item.tipo]
  const inicio = useRef<{ x: number; y: number; col: number; t: Tamano } | null>(null)
  const a = (ancho: number, alto: number) => {
    const t = { ancho: encastrar(ancho, 'ancho', min.ancho), alto: encastrar(alto, 'alto', min.alto) }
    if (t.ancho !== item.ancho || t.alto !== item.alto) onTamano(t)
  }
  return (
    <Button type="button" variant="ghost" size="icon" aria-label={`Tamaño de ${titulo}: ${item.ancho} columnas por ${item.alto} ${item.alto === 1 ? 'fila' : 'filas'}. Flechas para cambiarlo`}
      title="Arrastrá para cambiar el tamaño"
      className="absolute bottom-0 right-0 z-10 hidden cursor-nwse-resize touch-none border bg-muted md:inline-flex"
      onKeyDown={e => {
        const d = PASO[e.key]
        if (!d) return
        e.preventDefault()
        a(item.ancho + d[0], item.alto + d[1])
      }}
      onPointerDown={e => {
        const grilla = e.currentTarget.closest('[data-grilla]')
        if (!grilla) return
        e.currentTarget.setPointerCapture(e.pointerId)
        inicio.current = { x: e.clientX, y: e.clientY, col: (grilla.clientWidth + GAP) / 12, t: { ancho: item.ancho, alto: item.alto } }
      }}
      onPointerMove={e => {
        const i = inicio.current
        if (i) a(i.t.ancho + (e.clientX - i.x) / i.col, i.t.alto + (e.clientY - i.y) / (FILA + GAP))
      }}
      onPointerUp={() => { inicio.current = null }}
      onPointerCancel={() => { inicio.current = null }}>
      <MoveDiagonal2 className="h-4 w-4" />
    </Button>
  )
}

// Celda del Dashboard en modo edición: barra (asa, título, ▲▼, opciones, quitar) sobre el contenido vivo pero
// sin interacción, y el asa de tamaño en la esquina. Las escuchas del arrastre van solo en el asa de mover.
export default function EdicionGadget({ item, className, primero, ultimo, conOpciones, onMover, onTamano, onOpciones, onQuitar, children }: {
  item: ItemGadget; className: string; primero: boolean; ultimo: boolean; conOpciones: boolean
  onMover: (delta: -1 | 1) => void; onTamano: (t: Tamano) => void; onOpciones: () => void; onQuitar: () => void
  children: ReactNode
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id })
  const c = { ...CATALOGO[item.tipo], titulo: useTituloGadget()(item) }
  // Tras ▲/▼ (React mueve el nodo y el botón puede quedar deshabilitado en un extremo) el foco vuelve
  // al mismo botón, o a la otra flecha, o al asa; si no, caería en <body>
  const grip = useRef<HTMLButtonElement>(null)
  const arriba = useRef<HTMLButtonElement>(null)
  const abajo = useRef<HTMLButtonElement>(null)
  const foco = useRef<-1 | 1 | null>(null)
  useLayoutEffect(() => {
    const f = foco.current
    if (f === null) return
    foco.current = null
    const orden = f === -1 ? [arriba, abajo] : [abajo, arriba]
    ;(orden.map(r => r.current).find(b => b && !b.disabled) ?? grip.current)?.focus()
  })
  const moverCon = (d: -1 | 1) => { foco.current = d; onMover(d) }
  return (
    // Translate y no Transform: con anchos distintos rectSortingStrategy escala y deformaría el contenido
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`${className} relative flex flex-col ${isDragging ? 'z-10 opacity-80' : ''}`}>
      <div className="flex items-center gap-1 rounded-t-sm border border-b-0 bg-muted px-1">
        <Button ref={grip} variant="ghost" size="icon" aria-label={`Arrastrar ${c.titulo}`} className="cursor-grab touch-none" {...attributes} {...listeners}>
          <GripVertical className="h-4 w-4" />
        </Button>
        {/* mismas clases que Label (etiqueta de la guía) */}
        <span className="mr-auto truncate text-[11px] font-semibold uppercase leading-none tracking-wider text-muted-foreground">{c.titulo}</span>
        <Button ref={arriba} variant="ghost" size="icon" aria-label={`Subir ${c.titulo}`} disabled={primero} onClick={() => moverCon(-1)}><ChevronUp className="h-4 w-4" /></Button>
        <Button ref={abajo} variant="ghost" size="icon" aria-label={`Bajar ${c.titulo}`} disabled={ultimo} onClick={() => moverCon(1)}><ChevronDown className="h-4 w-4" /></Button>
        {conOpciones && <Button variant="ghost" size="icon" aria-label={`Opciones de ${c.titulo}`} onClick={onOpciones}><Settings className="h-4 w-4" /></Button>}
        <Button variant="ghost" size="icon" aria-label={`Quitar ${c.titulo}`} onClick={onQuitar}><X className="h-4 w-4" /></Button>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden pointer-events-none select-none border border-dashed border-input p-1">{children}</div>
      <AsaTamano item={item} titulo={c.titulo} onTamano={onTamano} />
    </div>
  )
}
