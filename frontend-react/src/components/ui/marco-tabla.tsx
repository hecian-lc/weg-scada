import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { rotulosDeFila } from '@/lib/rotulosTabla'

// Marco de toda tabla de datos. Si la tabla no entra en el ancho que tiene (celular, tablet, panel angosto), cada
// fila pasa a ser una ficha con el encabezado como rótulo (estilos en index.css, `data-fichas`), en vez de
// desplazarse de costado. Mide el contenido real, así que no hay que elegir un ancho de corte por tabla.
function rotular(tabla: HTMLTableElement) {
  const ths = [...(tabla.tHead?.rows[0]?.cells ?? [])]
  const encabezados = ths.flatMap(th => [th.querySelector('.sr-only') ? '' : th.textContent!.trim(), ...Array<string>(th.colSpan - 1).fill('')])
  for (const fila of [...tabla.tBodies].flatMap(b => [...b.rows]).concat([...(tabla.tFoot?.rows ?? [])])) {
    const celdas = [...fila.cells]
    const rotulos = rotulosDeFila(encabezados, celdas.map(c => c.colSpan))
    // El título de la ficha es la primera celda con texto (antes puede haber una casilla o un interruptor). Si la
    // fila empieza con un campo para editar no hay título: lo que sigue (p. ej. un valor en vivo) no la nombra.
    const primera = celdas.find(c => c.querySelector('input:not([type=checkbox]), select') || (c.textContent!.trim() && !c.querySelector('[role=switch], [role=checkbox], input')))
    const titulo = primera?.querySelector('input, select') ? undefined : primera
    celdas.forEach((c, i) => {
      const r = c === titulo ? null : rotulos[i]
      c.toggleAttribute('data-titulo', c === titulo)
      if (r) c.setAttribute('data-rotulo', r)
      else c.removeAttribute('data-rotulo')
    })
  }
}

export function MarcoTabla({ className = '', children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const marco = ref.current
    const tabla = marco?.querySelector('table')
    if (!marco || !tabla) return
    const anchos = () => `${marco.clientWidth}/${tabla.offsetWidth}`
    let medido = ''
    const medir = () => {
      // Mientras mide conserva el alto: la tabla es más baja que las fichas y la página perdía el desplazamiento
      marco.style.minHeight = `${marco.offsetHeight}px`
      marco.removeAttribute('data-fichas')
      if (marco.scrollWidth - marco.clientWidth > 1) { rotular(tabla); marco.setAttribute('data-fichas', '') }
      marco.style.minHeight = ''
      medido = anchos()
    }
    medir()
    // Cambió el ancho del lugar o el de la tabla (un texto más largo). Solo el alto no importa.
    const ro = new ResizeObserver(() => { if (anchos() !== medido) medir() })
    ro.observe(marco)
    ro.observe(tabla)
    // Filas o celdas nuevas: se vuelven a rotular y a medir
    const mo = new MutationObserver(medir)
    mo.observe(tabla, { childList: true, subtree: true })
    return () => { ro.disconnect(); mo.disconnect() }
  }, [])
  // relative: los textos sr-only son absolutos y, sin esto, ensanchaban la página
  return <div ref={ref} className={`relative overflow-x-auto ${className}`}>{children}</div>
}
