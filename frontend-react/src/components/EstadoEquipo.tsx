import { Estado } from './SimboloEstado'
import { TEXTO_MARCHA, type EstadoEquipoT } from '../lib/estadoEquipo'

const desdeTxt = (ms: number) => {
  const d = new Date(ms)
  const hora = d.toLocaleTimeString('es-PY', { hour: '2-digit', minute: '2-digit', hour12: false })
  return d.toDateString() === new Date().toDateString() ? hora : `${d.toLocaleDateString('es-PY', { day: '2-digit', month: '2-digit' })} ${hora}`
}

// Estado de equipo en dos piezas: la etiqueta de lo que hace (verde relleno en marcha o cerrado, contorno gris si
// no) y, solo si hay algo anormal, la condición con su símbolo. Sin comunicación: «?» y desde cuándo; la etiqueta
// queda con el último estado conocido, en contorno.
export default function EstadoEquipo({ e, chico = false, className = '' }: { e: EstadoEquipoT; chico?: boolean; className?: string }) {
  const pieza = `${chico ? 'text-[11px] px-1.5 py-px' : 'text-xs px-2 py-0.5'} inline-flex items-center border font-semibold whitespace-nowrap`
  const c = e.condicion
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-2 gap-y-1 ${className}`}>
      <span className={`${pieza} ${e.relleno ? 'hlc-marcha border-transparent' : 'border-(--hlc-linea-campo) text-muted-foreground'}`}>
        {TEXTO_MARCHA[e.pieza]}
      </span>
      {c && (
        <span className={`${chico ? 'text-[11px]' : 'text-xs'} min-w-0`}>
          <Estado prioridad={c.prio} tamano={chico ? 'chico' : 'normal'} blink={c.prio === 'alta'}>
            <span className={c.prio === 'invalido' ? 'hlc-texto-invalido' : 'font-semibold'}>{c.texto}</span>
          </Estado>
          {c.desde != null && <span className="ml-1 font-mono text-muted-foreground tabular-nums">desde {desdeTxt(c.desde)}</span>}
        </span>
      )}
    </span>
  )
}
