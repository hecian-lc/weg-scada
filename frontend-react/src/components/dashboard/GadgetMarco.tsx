// Marco común de los gadgets del Dashboard: título, contexto y línea arriba, cuerpo abajo, y un error
// boundary para que un gadget roto no tire el Dashboard. También los datos compartidos entre gadgets.
import { Component, createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Card } from '../ui/card'
import type { Drive, Meter } from '../../types'
import type { DailyStat } from '@/lib/useDailyEnergy'

// chico: 0 = versión completa; 1 = número y nota (3 × 1); 2 = número, nota y detalle (3 × 2). Ver `versionChica`
export type GadgetProps<O> = { opciones: O; editando: boolean; chico: 0 | 1 | 2 }

// Calculado una vez en el Dashboard (useDailyStats consulta la API: no repetirlo por gadget)
export type DatosDashboard = { driveList: Drive[]; meterList: Meter[]; daily: Map<string, DailyStat> }
export const DatosDashboardCtx = createContext<DatosDashboard>({ driveList: [], meterList: [], daily: new Map() })
export const useDatosDashboard = () => useContext(DatosDashboardCtx)

// Lugares del encabezado que completa cada gadget desde su contenido
const EncabezadoCtx = createContext<{ contexto: HTMLElement | null; acciones: HTMLElement | null }>({ contexto: null, acciones: null })
// Contexto al lado del título (texto corto: conteo, período, equipo) y acciones a la derecha (enlace, controles)
export function Encabezado({ contexto, acciones }: { contexto?: ReactNode; acciones?: ReactNode }) {
  const lugar = useContext(EncabezadoCtx)
  return <>
    {lugar.contexto && contexto && createPortal(contexto, lugar.contexto)}
    {lugar.acciones && acciones && createPortal(acciones, lugar.acciones)}
  </>
}
// Enlace de las acciones del encabezado
export const ENLACE = 'text-xs text-muted-foreground hover:text-foreground hover:underline'

class Boundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false }
  static getDerivedStateFromError() { return { error: true } }
  render() {
    return this.state.error ? <p className="text-sm text-muted-foreground">No se pudo mostrar este gadget.</p> : this.props.children
  }
}

// `sinTitulo`: en una fila de alto no entran el encabezado y el contenido (indicadores angostos, y al personalizar,
// donde el título ya está en la barra). `sinRelleno`: el contenido llega a los bordes (listas, indicadores).
// Con scroll si el contenido no entra. Un cuerpo vacío (data-cuerpo:empty) oculta la celda: ver Dashboard.
export default function GadgetMarco({ titulo, sinTitulo, sinRelleno, children }: { titulo: string; sinTitulo?: boolean; sinRelleno?: boolean; children: ReactNode }) {
  const [contexto, setContexto] = useState<HTMLElement | null>(null)
  const [acciones, setAcciones] = useState<HTMLElement | null>(null)
  const lugar = useMemo(() => ({ contexto, acciones }), [contexto, acciones])
  return (
    <Card className="flex h-full min-h-0 flex-col">
      {!sinTitulo && (
        // z-10: el menú de exportar del gráfico se abre sobre el cuerpo
        <header className="@container relative z-10 flex h-10 shrink-0 max-md:h-11 pointer-coarse:h-11 items-center gap-2 border-b px-3.5">
          <h2 className="truncate text-[17px] font-semibold leading-tight" title={titulo}>{titulo}</h2>
          <div ref={setContexto} className="min-w-0 flex-1 truncate text-xs text-muted-foreground" />
          <div ref={setAcciones} className="flex shrink-0 items-center gap-2 empty:hidden" />
        </header>
      )}
      <div data-cuerpo className={`min-h-0 flex-1 overflow-auto ${sinRelleno ? '' : 'px-3.5 py-2.5'}`}>
        <EncabezadoCtx.Provider value={lugar}><Boundary>{children}</Boundary></EncabezadoCtx.Provider>
      </div>
    </Card>
  )
}
