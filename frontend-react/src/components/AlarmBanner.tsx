import { Link } from 'react-router'
import { Estado } from './SimboloEstado'
import { useDrivesStore, selectDriveList, driveHasAnyAlarm, driveAlarmLabel } from '../store/drives'
import type { Alarm } from '../lib/alarmas'
import { useAlarmasStore } from '../store/alarmas'
import { prioridadAlarma } from '../lib/prioridadAlarma'
import { variante, tipoLabel } from '../lib/alarmas'

// Franja con la alarma activa más grave (la primera de /api/alarms/activas, ya ordenada por prioridad), con el
// mismo símbolo y variante que la vista Alarmas: relleno y negrita si nadie la reconoció. Sin nada vigente no se
// muestra. Sin la raya de color: el color va solo en el símbolo. Sin respuesta de la API, sale del estado en vivo.
export default function AlarmBanner() {
  const vigentes = useVigentes()
  const drives = useDrivesStore(s => s.drives)
  const top = vigentes[0]
  if (!top) return null
  const p = prioridadAlarma(top.type)
  const v = variante(top)
  return (
    <div className={`${v === 'sin-reconocer' ? 'hlc-alarma--sin-reconocer font-semibold ' : ''}flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 border bg-card`}>
      <Estado prioridad={p} variante={v} blink={p === 'alta' && v === 'sin-reconocer'}>
        <span className="text-sm">{drives.get(top.device)?.displayName || top.device}</span>
      </Estado>
      <span className="text-sm truncate min-w-0">{tipoLabel(top.type)} · {top.text}</span>
      <Link to="/alarmas" className="hlc-btn hlc-btn--secundario ml-auto no-underline">Ver alarmas ({vigentes.length})</Link>
    </div>
  )
}

// Alarmas vigentes, la más grave primero (las usan la franja y el gadget del Dashboard)
export function useVigentes(): Alarm[] {
  const activas = useAlarmasStore(s => (s.error ? null : s.activas))
  const drives = useDrivesStore(s => s.drives)
  return activas ? activas.filter(a => a.end === null) : enVivo(selectDriveList(drives))
}

// Respaldo: falla > sin comunicación > alarma, como pendientes (no se sabe si alguien las reconoció)
function enVivo(ds: ReturnType<typeof selectDriveList>): Alarm[] {
  const a = (device: string, type: string, text: string): Alarm => ({ device, type, text, start: 0, end: null, pendiente: type !== 'SIN_COMUNICACION' })
  return [
    ...ds.filter(d => d.online && d.hasFault).map(d => a(d.name, 'FALLA', d.faultText || 'Falla')),
    ...ds.filter(d => !d.online && d.license !== 'excedido' && !d.fueraServicio).map(d => a(d.name, 'SIN_COMUNICACION', d.sinEnlace ? `Sin enlace (${d.sinEnlace})` : 'Sin respuesta')),
    ...ds.filter(d => d.online && !d.hasFault && driveHasAnyAlarm(d)).map(d => a(d.name, 'ALARMA_EQUIPO', driveAlarmLabel(d) || 'Alarma')),
  ]
}
