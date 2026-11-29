import { cn } from '../lib/utils'
import { SimboloEstado, type Prioridad } from './SimboloEstado'

// Contador de alarmas por prioridad: el símbolo unificado de la marca y la cantidad en una burbuja arriba a la
// derecha, como las notificaciones. Así no se lee «1 1» (el número del símbolo es la prioridad, no la cantidad).
// Con alarmas: símbolo relleno y burbuja en el color del texto. En cero o sin dato: símbolo en contorno, atenuado,
// y burbuja en contorno gris. El nombre accesible lo pone quien lo usa (aria-label del enlace).
export function ContadorAlarma({ prioridad, n, activo, blink }: {
  prioridad: Prioridad; n: number | string; activo: boolean; blink?: boolean
}) {
  return (
    <span className="relative inline-flex" aria-hidden>
      <span className={cn('hlc-estado', !activo && 'opacity-60')}>
        <SimboloEstado prioridad={prioridad} variante={activo ? undefined : 'reconocida'} className={blink ? 'blink' : ''} />
      </span>
      <span className={cn(
        'absolute -right-3 -top-1.5 h-4 min-w-4 rounded-full px-1 text-center font-mono text-[10px] font-bold leading-4',
        activo ? 'bg-foreground text-background' : 'border border-border bg-card leading-[14px] text-muted-foreground'
      )}>{n}</span>
    </span>
  )
}
