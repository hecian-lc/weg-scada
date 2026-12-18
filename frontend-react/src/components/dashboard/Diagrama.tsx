import '@xyflow/react/dist/style.css'
import { Link } from 'react-router'
import { ReactFlow, ConnectionMode } from '@xyflow/react'
import { useTheme } from '@/lib/theme'
import { useDibujo } from '../unifilar/useDibujo'
import { UnifilarCtx } from '../unifilar/contexto'
import { nodeTypes, edgeTypes, SIN_MARCA } from '../unifilar/Simbolos'

// Red general del unifilar en vivo, solo para mirar: un clic abre Diagramas para operar
export default function Diagrama() {
  const { theme } = useTheme()
  const { data, error, vivos, resultados, dibujo, res, colores, nodes, edges } = useDibujo('general', false)
  if (error) return <div role="alert" className="hlc-error text-sm">No se pudo cargar el unifilar: {error}</div>
  if (!data || !vivos) return <div className="text-sm text-muted-foreground">Cargando…</div>
  if (!dibujo || !res || dibujo.nodos.length === 0) return <div className="text-sm text-muted-foreground">La red general todavía no tiene elementos.</div>
  return (
    <Link to="/diagramas" aria-label="Abrir el diagrama unifilar" className="block h-full min-h-[240px]">
      <UnifilarCtx.Provider value={{ vivos, res, colores, dibujos: data.dibujos, resultados }}>
        <ReactFlow proOptions={SIN_MARCA} nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} colorMode={theme}
          nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} connectionMode={ConnectionMode.Loose}
          panOnDrag={false} zoomOnScroll={false} zoomOnPinch={false} zoomOnDoubleClick={false} preventScrolling={false}
          minZoom={0.05} fitView fitViewOptions={{ padding: 0.1 }} />
      </UnifilarCtx.Provider>
    </Link>
  )
}
