import { useEffect, useRef, useState, type KeyboardEvent } from 'react'

// Menú desplegable propio (no hay popover de Radix instalado), para MenuUsuario y «Más ▾»: al abrir, el foco va al
// primer ítem; flechas, Inicio/Fin; Esc cierra y el foco vuelve al botón; Tab o un clic afuera cierran.
export function useMenu() {
  const [abierto, setAbierto] = useState(false)
  const boton = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  const items = () => [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
  const cerrar = (volverAlBoton = true) => { setAbierto(false); if (volverAlBoton) boton.current?.focus() }

  useEffect(() => {
    if (!abierto) return
    items()[0]?.focus()
    const fuera = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node) && !boton.current?.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('pointerdown', fuera)
    return () => document.removeEventListener('pointerdown', fuera)
  }, [abierto])

  const teclaMenu = (e: KeyboardEvent) => {
    const lista = items()
    const i = lista.indexOf(document.activeElement as HTMLElement)
    const ir = (j: number) => { e.preventDefault(); lista[(j + lista.length) % lista.length]?.focus() }
    if (e.key === 'ArrowDown') ir(i + 1)
    else if (e.key === 'ArrowUp') ir(i - 1)
    else if (e.key === 'Home') ir(0)
    else if (e.key === 'End') ir(lista.length - 1)
    else if (e.key === 'Escape') { e.preventDefault(); cerrar() }
    else if (e.key === 'Tab') cerrar(false)
  }
  const teclaBoton = (e: KeyboardEvent) => { if (e.key === 'ArrowDown' && !abierto) { e.preventDefault(); setAbierto(true) } }
  const elegir = (f: () => void) => () => { cerrar(); f() }

  return { abierto, setAbierto, boton, menu, teclaMenu, teclaBoton, elegir }
}
