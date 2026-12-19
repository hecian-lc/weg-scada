import { useEffect, useMemo } from 'react'
import { Link } from 'react-router'
import { useDrivesStore, computeStats } from '../store/drives'
import { useAlarmasStore, sondearAlarmas } from '../store/alarmas'
import { useNow } from '../lib/useNow'
import { contadoresPlanta } from '../lib/contadores'
import { conteoActivas, type Conteo } from '../lib/alarmas'
import { claseContador, textoContador } from '../marca/hecian-estados.js'

// Contadores de la franja superior (marca v1.0.0): cuadrados con la cantidad adentro, en orden fijo
// alta · sin comunicación · baja; en cero, contorno gris. Cuentan las alarmas vigentes de /api/alarms/activas
// (lo mismo que lista la vista Alarmas); sin respuesta o con error, el estado en vivo.
// Componente propio para que los mensajes MQTT no re-rendericen toda la App.
export default function StatusBar() {
  const drives = useDrivesStore(s => s.drives)
  const meters = useDrivesStore(s => s.meters)
  const conDato = useDrivesStore(s => s.listo && s.connected)
  const activas = useAlarmasStore(s => (s.error ? null : s.activas))
  useEffect(sondearAlarmas, [])

  // Medidores caídos: weg-api no registra eventos de medidores, se suman siempre desde el estado en vivo
  const metersOff = useMemo(() => [...meters.values()].filter(m => !m.online && m.license !== 'excedido').length, [meters])
  const conteo = useMemo((): Conteo | null => {
    // sin MQTT en el navegador el estado de los medidores está congelado: no se suma
    if (activas) { const c = conteoActivas(activas); return { ...c, invalido: c.invalido + (conDato ? metersOff : 0) } }
    if (!conDato) return null
    const s = computeStats(drives)
    return { alta: s.faults, media: 0, invalido: s.offline + metersOff, baja: s.alarms }
  }, [activas, conDato, drives, metersOff])

  return (
    <div className="flex items-center gap-1.5">
      {contadoresPlanta(conteo).map(c => {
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
