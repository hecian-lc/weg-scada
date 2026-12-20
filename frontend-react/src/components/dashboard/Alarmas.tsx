import { Link } from 'react-router'
import { Estado } from '../SimboloEstado'
import { useDrivesStore, selectDriveList, driveHasAnyAlarm, driveAlarmLabel } from '../../store/drives'
import { useAlarmasStore } from '../../store/alarmas'
import { prioridadAlarma } from '@/lib/prioridadAlarma'
import { variante, tipoLabel, type Alarm } from '@/lib/alarmas'
import { Encabezado, ENLACE, type GadgetProps } from './GadgetMarco'

// Alarmas vigentes, la más grave primero (/api/alarms/activas, ya ordenada). Sin respuesta de la API, del estado en vivo.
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

const hora = (ms: number) => ms ? new Date(ms).toLocaleTimeString('es-PY', { hour: '2-digit', minute: '2-digit', hour12: false }) : ''

// Lista de alarmas vigentes, la más grave arriba, con el mismo símbolo y variante que la vista Alarmas.
// Sin alarmas no dibuja nada y la celda se oculta; en edición queda un aviso para poder moverlo.
export default function Alarmas({ editando }: GadgetProps<Record<string, never>>) {
  const vigentes = useVigentes()
  const drives = useDrivesStore(s => s.drives)
  if (!vigentes.length) return editando ? <p className="px-3.5 py-2.5 text-sm text-muted-foreground">Sin alarmas activas.</p> : null
  return (
    <>
      <Encabezado contexto={vigentes.length} acciones={<Link to="/alarmas" className={ENLACE}>Ver alarmas</Link>} />
      <ul className="divide-y">
        {vigentes.map((a, i) => {
          const p = prioridadAlarma(a.type), v = variante(a)
          return (
            <li key={`${a.device}-${a.type}-${a.start}-${i}`} className={`${v === 'sin-reconocer' ? 'hlc-alarma--sin-reconocer font-semibold ' : ''}flex items-center gap-x-3 gap-y-0.5 px-3.5 py-1.5 text-sm max-md:flex-wrap`}>
              <Estado prioridad={p} variante={v} blink={p === 'alta' && v === 'sin-reconocer'}>
                <span className="w-32 truncate max-md:w-auto">{drives.get(a.device)?.displayName || a.device}</span>
              </Estado>
              <span className="min-w-0 flex-1 truncate max-md:order-last max-md:basis-full max-md:whitespace-normal">{tipoLabel(a.type)} · {a.text}</span>
              <span className="ml-auto font-mono text-xs tabular-nums text-muted-foreground">{hora(a.start)}</span>
            </li>
          )
        })}
      </ul>
    </>
  )
}
