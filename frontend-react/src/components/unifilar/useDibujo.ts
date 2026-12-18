import { useEffect, useMemo } from 'react'
import type { Edge, Node } from '@xyflow/react'
import { useNow } from '../../lib/useNow'
import { aFlow, zoomLetra } from '../../lib/unifilar'
import { energizarTodos, estadoEnlace, kwSale, listaAlarmas } from '../../lib/energizar'
import type { Vivos } from '../../lib/energizar'
import type { Dibujo } from '../../lib/unifilar'
import { useDrivesStore } from '../../store/drives'
import { useConfigStore } from '../../store/config'
import { useUnifilarStore } from '../../store/unifilar'
import { ESTILO_DATOS, ESTILO_MEDICION, colorDe, esPuntoMedicion } from './contexto'
import { fmt } from '../CampoBase'

export const CLICABLES = ['reco', 'reg', 'gen', 'medidor', 'bomba', 'caudalimetro']

const kwTexto = (d: Dibujo, e: { source: string; target: string }, sentido: 1 | -1, v: Vivos) => {
  const kw = kwSale(d, e, sentido, v)
  return kw == null ? undefined : fmt(kw, 0, 'kW')
}

// Un dibujo del unifilar listo para ReactFlow: nodos, conexiones energizadas y alarmas, con los datos en vivo.
// Lo usan la vista Diagramas y el gadget del Dashboard (solo lectura).
export function useDibujo(id: string, puedeManiobrar: boolean) {
  const { data, error, cargar } = useUnifilarStore()
  const drives = useDrivesStore(s => s.drives)
  const meters = useDrivesStore(s => s.meters)
  const flowmeters = useDrivesStore(s => s.flowmeters)
  const comms = useDrivesStore(s => s.comms)
  const campo = useDrivesStore(s => s.campo)
  const config = useConfigStore(s => s.config)
  const ahora = useNow()
  useEffect(() => { cargar() }, [cargar])

  const vivos = useMemo<Vivos | null>(
    () => config ? { campo, meters, drives, flowmeters, comms, config, ahora } : null,
    [campo, meters, drives, flowmeters, comms, config, ahora])

  // Energización de todos los dibujos: el general primero (los sitios pueden tomar estado de él)
  const resultados = useMemo(() => data && vivos ? energizarTodos(data, vivos) : new Map(), [data, vivos])

  const dibujo = data?.dibujos.find(d => d.id === id)
  const res = dibujo && resultados.get(dibujo.id)
  const colores = data?.colores ?? 'portal'

  const flow = useMemo(() => dibujo ? aFlow(dibujo) : null, [dibujo])
  const nodes = useMemo(() => (flow?.nodes ?? []).map(n => ({
    ...n, draggable: false, selectable: CLICABLES.includes(n.type) || (puedeManiobrar && n.type === 'seccionador'), ...(n.type === 'recuadro' ? { zIndex: -1 } : {}),
  })) as Node[], [flow, puedeManiobrar])
  // el rótulo de una conexión usa el tamaño de letra de su equipo
  const zoomDe = (nodo: string) => zoomLetra(dibujo?.nodos.find(n => n.id === nodo)?.letra)
  // los kW salen del medidor de arriba o, si no, de la bomba de abajo (ver kwSale)
  const zoomKw = (e: { source: string; target: string }, sentido?: 1 | -1) => {
    const [arriba, abajo] = sentido === -1 ? [e.target, e.source] : [e.source, e.target]
    return zoomDe(dibujo?.nodos.find(n => n.id === arriba)?.tipo === 'medidor' ? arriba : abajo)
  }
  const edges = useMemo(() => (flow?.edges ?? []).map(e => {
    if (esPuntoMedicion(e.sourceHandle)) return { ...e, type: 'orto', selectable: false, style: ESTILO_MEDICION }
    if (e.sourceHandle === 'd' && dibujo && vivos) {
      const est = estadoEnlace(dibujo, { id: e.id, desde: [e.source, 'd'], hasta: [e.target, 'd'] }, vivos)
      return { ...e, type: 'orto', selectable: false, style: ESTILO_DATOS[est], data: est === 'cortado' ? { kw: '✕ sin datos', alerta: true, zoom: zoomDe(e.source) } : {} }
    }
    const c = colorDe(res?.tramos.get(e.id) ?? 'desconocido', colores)
    const sentido = res?.sentido.get(e.id)
    return { ...e, type: 'orto', selectable: false, data: { sentido, kw: sentido && vivos && dibujo ? kwTexto(dibujo, e, sentido, vivos) : undefined, zoom: zoomKw(e, sentido) },
      style: { stroke: c.stroke, strokeWidth: 3, strokeDasharray: c.dash } }
  }) as Edge[], [flow, res, colores, vivos, dibujo])
  const alarmas = useMemo(() => dibujo && vivos && data ? listaAlarmas(dibujo, data.dibujos, vivos) : [], [dibujo, vivos, data])

  return { data, error, vivos, resultados, dibujo, res, colores, nodes, edges, alarmas }
}
