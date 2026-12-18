import { Link } from 'react-router'
import { useDrivesStore } from '../../store/drives'
import { useConfigStore } from '../../store/config'
import EstadoEquipo from '../EstadoEquipo'
import { estadoEquipo } from '@/lib/estadoEquipo'
import { recoDatos } from '../RecoCard'
import { regDatos } from '../RegCard'
import { fmt } from '../CampoBase'
import { Estado } from '../SimboloEstado'
import type { CampoConfig, CampoState } from '../../types'

const sinCom = (st: CampoState) => estadoEquipo({ online: false, marcha: 'abierto', desde: st.ts ?? null })
// Antes de la primera lectura no se sabe si hay comunicación: gris, no celeste
const ESPERANDO = <span className="text-xs text-muted-foreground">Esperando lectura</span>

function Fila({ nombre, estado, dato }: { nombre: string; estado: React.ReactNode; dato?: string }) {
  return (
    <li className="flex items-center justify-between gap-2 py-1.5 text-[13px]">
      <span className="min-w-0 truncate font-semibold">{nombre}</span>
      <span className="flex shrink-0 items-center gap-2">
        {dato && <span className="font-mono text-xs tabular-nums text-muted-foreground">{dato}</span>}
        {estado}
      </span>
    </li>
  )
}

// Reconectadores (cerrado / abierto / disparo) y reguladores (tap y auto/manual), una fila por equipo
export default function RegulRecos() {
  const config = useConfigStore(s => s.config)
  const campo = useDrivesStore(s => s.campo)
  const activos = (l?: CampoConfig[]) => (l ?? []).filter(c => c.enabled !== false)
  const recos = activos(config?.reconectadores), regs = activos(config?.reguladores)
  if (!recos.length && !regs.length) return <div className="text-sm text-muted-foreground">No hay reguladores ni reconectadores configurados.</div>
  return (
    <div className="flex flex-col gap-2">
      <ul className="divide-y border-y">
        {recos.map(c => {
          const st = campo.get(c.name), d = recoDatos(st)
          if (!st) return <Fila key={c.name} nombre={c.name} estado={ESPERANDO} />
          const e = !d.live ? sinCom(st) : d.e ? estadoEquipo({ online: true, marcha: d.e === 'cerrado' ? 'cerrado' : 'abierto', falla: d.e === 'disparo' ? 'Disparo' : null }) : null
          return <Fila key={c.name} nombre={c.name} estado={e ? <EstadoEquipo chico e={e} /> : <span className="text-muted-foreground">—</span>} />
        })}
        {regs.map(c => {
          const st = campo.get(c.name), d = regDatos(st, c)
          if (!st) return <Fila key={c.name} nombre={c.name} estado={ESPERANDO} />
          if (!d.live) return <Fila key={c.name} nombre={c.name} estado={<EstadoEquipo chico e={sinCom(st)} />} />
          // Como en la tabla de Equipos: modo AUTO / MANUAL y la condición solo si hay algo anormal
          const anormal = d.enLimite ? 'Tap en límite' : d.fuera ? 'Tensión fuera de rango' : null
          return <Fila key={c.name} nombre={c.name} dato={d.tap != null ? `TAP ${fmt(d.tap, 0)}` : undefined} estado={<>
            <span className="text-[11px] font-bold tracking-wider">{d.v.auto == null ? '—' : d.manual ? 'MANUAL' : 'AUTO'}</span>
            {anormal && <span className="text-[11px]"><Estado prioridad="baja" tamano="chico"><span className="font-semibold">{anormal}</span></Estado></span>}
          </>} />
        })}
      </ul>
      <Link to="/equipos" className="self-end text-[11px] tracking-widest text-muted-foreground hover:text-foreground hover:underline">VER EQUIPOS</Link>
    </div>
  )
}
