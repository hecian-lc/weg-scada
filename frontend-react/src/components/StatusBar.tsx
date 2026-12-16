import { useMemo } from 'react'
import { Link } from 'react-router'
import { useDrivesStore, computeStats } from '../store/drives'
import { useNow } from '../lib/useNow'
import { contadoresPlanta } from '../lib/contadores'
import { claseContador, textoContador } from '../marca/hecian-estados.js'

// Contadores de la franja superior (marca v1.0.0): cuadrados con la cantidad adentro, en orden fijo
// alta · sin comunicación · baja; en cero, contorno gris. Componente propio para que los mensajes MQTT no
// re-rendericen toda la App.
export default function StatusBar() {
  const drives = useDrivesStore(s => s.drives)
  const meters = useDrivesStore(s => s.meters)
  const conDato = useDrivesStore(s => s.listo && s.connected)
  const s = useMemo(() => computeStats(drives), [drives])
  const metersOff = useMemo(() => [...meters.values()].filter(m => !m.online).length, [meters])

  return (
    <div className="flex items-center gap-1.5">
      {contadoresPlanta(s, metersOff, conDato).map(c => {
        const etiqueta = c.n == null ? `Sin dato de ${c.que}` : `${c.n} ${c.que}`
        return (
          <Link key={c.prio} to="/alarmas" title={etiqueta} aria-label={etiqueta}
            className={`${claseContador(c.prio, c.n ?? 0)} no-underline`}>
            {c.n == null ? '—' : textoContador(c.n)}
          </Link>
        )
      })}
    </div>
  )
}

// Aparte: re-renderiza cada segundo sin arrastrar al resto
export function Reloj() {
  const d = new Date(useNow(1000))
  return (
    <div className="flex flex-col leading-tight text-right font-mono">
      <span className="text-[17px] font-semibold">{d.toLocaleTimeString('es-AR', { hour12: false })}</span>
      <span className="text-xs text-muted-foreground">{d.toLocaleDateString('es-AR')}</span>
    </div>
  )
}
