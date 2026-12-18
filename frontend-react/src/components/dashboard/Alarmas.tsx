import { Link } from 'react-router'
import { useVigentes } from '../AlarmBanner'
import { Estado } from '../SimboloEstado'
import { Card } from '../ui/card'
import { useDrivesStore } from '../../store/drives'
import { prioridadAlarma } from '@/lib/prioridadAlarma'
import { variante, tipoLabel } from '@/lib/alarmas'
import type { GadgetProps } from './GadgetMarco'

const hora = (ms: number) => ms ? new Date(ms).toLocaleTimeString('es-PY', { hour: '2-digit', minute: '2-digit', hour12: false }) : ''

// Lista de alarmas vigentes, la más grave arriba, con el mismo símbolo y variante que la vista Alarmas.
// Sin alarmas no dibuja nada y la celda se oculta; en edición queda un aviso para poder moverlo.
export default function Alarmas({ editando }: GadgetProps<Record<string, never>>) {
  const vigentes = useVigentes()
  const drives = useDrivesStore(s => s.drives)
  if (!vigentes.length) return editando ? <p className="border px-4 py-2 text-sm text-muted-foreground">Sin alarmas activas.</p> : null
  return (
    <Card className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b px-3 py-1.5">
        <h2 className="text-xs font-bold tracking-widest">ALARMAS ACTIVAS</h2>
        <span className="font-mono text-[11px] text-muted-foreground">{vigentes.length}</span>
        <Link to="/alarmas" className="hlc-btn hlc-btn--secundario ml-auto no-underline">Ver alarmas</Link>
      </div>
      <ul className="min-h-0 flex-1 divide-y overflow-auto">
        {vigentes.map((a, i) => {
          const p = prioridadAlarma(a.type), v = variante(a)
          return (
            <li key={`${a.device}-${a.type}-${a.start}-${i}`} className={`${v === 'sin-reconocer' ? 'hlc-alarma--sin-reconocer font-semibold ' : ''}flex items-center gap-3 px-3 py-1.5 text-sm`}>
              <Estado prioridad={p} variante={v} blink={p === 'alta' && v === 'sin-reconocer'}>
                <span className="w-32 truncate">{drives.get(a.device)?.displayName || a.device}</span>
              </Estado>
              <span className="min-w-0 flex-1 truncate">{tipoLabel(a.type)} · {a.text}</span>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">{hora(a.start)}</span>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
