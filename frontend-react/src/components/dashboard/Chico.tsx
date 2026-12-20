// Versión chica de un gadget (3 columnas): un número, su nota y, en dos filas, un detalle
import type { ReactNode } from 'react'
import { SimboloEstado } from '../SimboloEstado'
import type { Nota } from '@/lib/chico'

// valor null = N/D. La unidad va al lado del número: el tamaño se ajusta al ancho para que entren los dos
// (0,6 em por letra en JetBrains Mono; 7,5 px por letra de la unidad)
export default function Chico({ valor, unidad, nota, children }: { valor: string | null; unidad: string; nota: Nota | null; children?: ReactNode }) {
  const texto = valor ?? 'N/D'
  const ancho = valor === null ? 0 : unidad.length * 7.5 + 8
  return (
    <div className="@container flex h-full flex-col gap-1.5">
      <div className={`whitespace-nowrap font-mono font-semibold leading-none tabular-nums ${valor === null ? 'hlc-texto-invalido' : ''}`}
        style={{ fontSize: `min(${children ? 34 : 30}px, calc((100cqw - ${ancho}px) / ${(texto.length * 0.6).toFixed(1)}))` }}>
        {texto}{valor !== null && unidad && <span className="ml-1.5 font-sans text-sm font-medium text-muted-foreground">{unidad}</span>}
      </div>
      {nota && (
        <div className="hlc-estado min-w-0 text-[13px] leading-tight" title={nota.texto}>
          {nota.prioridad && <SimboloEstado prioridad={nota.prioridad} className={nota.prioridad === 'alta' ? 'blink' : ''} />}
          <span className={`min-w-0 truncate ${nota.prioridad ? '' : 'text-muted-foreground'}`}>{nota.texto}</span>
        </div>
      )}
      {children && <div className="flex min-h-12 flex-1 flex-col justify-end pt-1">{children}</div>}
    </div>
  )
}

// Parte de un total (en marcha, en línea): solo acompaña al número, que ya lo dice con texto
export const Parte = ({ n, total }: { n: number; total: number }) => (
  <div aria-hidden className="mb-1 h-2 rounded-sm bg-muted"><div className="h-full rounded-sm bg-muted-foreground" style={{ width: `${total ? (n / total) * 100 : 0}%` }} /></div>
)

// Tendencia sin ejes: la forma de la última hora
export function Linea({ puntos, color, titulo }: { puntos: { ts: number; v: number }[]; color: string; titulo: string }) {
  if (puntos.length < 2) return null
  const vs = puntos.map(p => p.v), maxV = Math.max(...vs), minV = Math.min(...vs)
  // La escala abarca al menos el 20 % del valor: una variación de 1 % no se dibuja como un salto
  const alto = Math.max(maxV - minV, Math.abs(maxV) * 0.2) || 1, min = (maxV + minV - alto) / 2
  const t0 = puntos[0].ts, span = puntos[puntos.length - 1].ts - t0 || 1
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label={titulo} className="h-full min-h-0 w-full flex-1">
      <title>{titulo}</title>
      <polyline fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke"
        points={puntos.map(p => `${(((p.ts - t0) / span) * 100).toFixed(1)},${(95 - ((p.v - min) / alto) * 90).toFixed(1)}`).join(' ')} />
    </svg>
  )
}
