import Segmentado from '../components/Segmentado'
import Leyenda from '../components/unifilar/Leyenda'
import { Estado } from '../components/SimboloEstado'
import { SkeletonVista } from '../components/ui/skeleton'
import '@xyflow/react/dist/style.css'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ReactFlow, Background, Controls, ConnectionMode } from '@xyflow/react'
import type { ReactFlowInstance } from '@xyflow/react'
import { Monitor, Pencil } from 'lucide-react'
import { debeEncuadrar } from '../lib/sala'
import FranjaSala from '../components/unifilar/FranjaSala'
import Exportar from '../components/unifilar/Exportar'
import { useBrandingStore } from '../store/branding'
import { useTheme } from '../lib/theme'
import { nombreVisible } from '../lib/unifilar'
import { listaAlarmas, type ItemAlarma } from '../lib/energizar'
import { useUnifilarStore } from '../store/unifilar'
import { useAuthStore } from '../store/auth'
import { useServerStore } from '../store/server'
import { UnifilarCtx } from '../components/unifilar/contexto'
import { nodeTypes, edgeTypes, SIN_MARCA } from '../components/unifilar/Simbolos'
import PanelEquipo from '../components/unifilar/PanelEquipo'
import Maniobra from '../components/unifilar/Maniobra'
import { useDibujo, CLICABLES } from '../components/unifilar/useDibujo'
import BarraAlarmas from '../components/unifilar/BarraAlarmas'

const Editor = lazy(() => import('../components/unifilar/Editor'))


export default function Unifilar() {
  const { id = 'general' } = useParams()
  const { theme } = useTheme()
  const aviso = useUnifilarStore(s => s.aviso)
  const [sel, setSel] = useState<string | null>(null)
  const [editando, setEditando] = useState(false)
  const [rf, setRf] = useState<ReactFlowInstance | null>(null)
  const area = useRef<HTMLDivElement>(null)
  const planta = useBrandingStore(s => s.name)
  const navigate = useNavigate()
  // editar: solo admin, solo en planta (no réplica) y no en celular
  const admin = useAuthStore(s => s.isAdmin())
  const replica = useServerStore(s => s.replica)
  const [ancho, setAncho] = useState(() => window.innerWidth >= 768)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const f = () => setAncho(mq.matches)
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [])
  // Modo sala de control (?sala=1): pantalla entera, re-encuadre solo, cursor que se oculta; no se edita
  const [params] = useSearchParams()
  const sala = params.get('sala') === '1'
  const puedeEditar = admin && !replica && ancho && !sala
  // abrir/cerrar seccionadores desde la vista (solo visual): cualquier usuario, en planta, fuera de la sala de control
  const puedeManiobrar = !replica && !sala
  const [maniobra, setManiobra] = useState<string | null>(null)
  const ultimaInteraccion = useRef(0), ultimoEncuadre = useRef(Date.now())
  const [cursorOculto, setCursorOculto] = useState(false)
  useEffect(() => {
    if (!sala || !rf) return
    const encuadrar = () => { rf.fitView({ padding: 0.2, duration: 400 }); ultimoEncuadre.current = Date.now() }
    const tarde = () => setTimeout(encuadrar, 150)
    const id = setInterval(() => { if (debeEncuadrar(Date.now(), ultimaInteraccion.current, ultimoEncuadre.current)) encuadrar() }, 30000)
    window.addEventListener('resize', tarde)
    document.addEventListener('fullscreenchange', tarde)
    return () => { clearInterval(id); window.removeEventListener('resize', tarde); document.removeEventListener('fullscreenchange', tarde) }
  }, [sala, rf])
  useEffect(() => {
    if (!sala) return
    let t: ReturnType<typeof setTimeout>
    const mover = () => { setCursorOculto(false); clearTimeout(t); t = setTimeout(() => setCursorOculto(true), 5000) }
    mover()
    window.addEventListener('mousemove', mover)
    return () => { clearTimeout(t); window.removeEventListener('mousemove', mover) }
  }, [sala])

  useEffect(() => setSel(null), [id])
  const { data, error, vivos, resultados, dibujo, res, colores, nodes, edges, alarmas } = useDibujo(id, puedeManiobrar)

  // Ubica el equipo en el lienzo y abre su panel; un sitio abre su dibujo
  const irA = (i: ItemAlarma) => {
    if (i.dibujo) return navigate(`/diagramas/${i.dibujo}${sala ? '?sala=1' : ''}`)
    rf?.fitView({ nodes: [{ id: i.id }], padding: 2, maxZoom: 1.5, duration: 400 })
    const n = dibujo?.nodos.find(x => x.id === i.id)
    if (n && CLICABLES.includes(n.tipo)) setSel(n.id)
  }

  // ?equipo=<nodo> (enlace desde otra pantalla): el encuadre inicial va a ese equipo y se abre su panel
  const equipoParam = params.get('equipo')
  const enfoque = equipoParam && dibujo?.nodos.some(n => n.id === equipoParam) ? equipoParam : null
  const aplicado = useRef('')
  useEffect(() => {
    const clave = `${id}:${enfoque}`
    if (!enfoque || aplicado.current === clave) return
    aplicado.current = clave
    const n = dibujo?.nodos.find(x => x.id === enfoque)
    if (n && CLICABLES.includes(n.tipo)) setSel(n.id)
  }, [enfoque, id, dibujo])

  if (error) return <div role="alert" className="hlc-error justify-center text-sm py-16">No se pudo cargar el unifilar: {error}</div>
  if (!data || !vivos) return <SkeletonVista tarjetas={3} />
  if (!dibujo || !res) return <div className="text-center text-muted-foreground text-sm py-16">No existe el dibujo «{id}». <Link to="/diagramas" className="text-primary underline">Ir a la red general</Link></div>

  const general = data.dibujos.find(d => d.tipo === 'general')
  const nodoSel = dibujo.nodos.find(n => n.id === sel)
  const nodoManiobra = dibujo.nodos.find(n => n.id === maniobra && n.tipo === 'seccionador')

  return (
    <div className={sala ? `fixed inset-0 z-40 flex flex-col gap-2 bg-background p-3${cursorOculto ? ' cursor-none' : ''}` : 'flex flex-col gap-3 h-full min-h-[480px]'}>
      {sala && <FranjaSala dibujo={dibujo} general={general} onSalir={() => navigate(`/diagramas/${dibujo.id}`)} />}
      {aviso &&<div className="border bg-card px-3 py-2 text-sm" style={{ borderColor: 'var(--p3)', boxShadow: 'inset 4px 0 0 var(--p3)' }}>{aviso}</div>}
      {editando && puedeEditar ? (
        <Suspense fallback={<SkeletonVista tarjetas={3} />}>
          <Editor vivos={vivos} dibujoInicial={id} onSalir={() => setEditando(false)} />
        </Suspense>
      ) : <>
      {!sala && <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="sr-only">Diagramas · {dibujo.nombre}</h1>
        {/* Un botón por dibujo, la red general primero; el cuadrado cuenta los equipos con alarma */}
        <Segmentado etiqueta="Dibujo" valor={dibujo.id} onCambio={d => navigate(`/diagramas/${d}`)}
          items={[...data.dibujos].sort((a, b) => Number(b.tipo === 'general') - Number(a.tipo === 'general')).map(d => {
            const n = listaAlarmas(d, data.dibujos, vivos).filter(i => i.alarmas.length).length
            return { key: d.id, label: <>{d.nombre}{n > 0 && <Estado prioridad="alta" tamano="chico" className="ml-1.5"><span className="sr-only">{n} con alarma</span></Estado>}</> }
          })} />
        <Leyenda colores={colores} />
        <div className="ml-auto flex items-center gap-1.5">
          {dibujo.nodos.length > 0 && <Exportar area={area} rf={rf} titulo={dibujo.nombre} planta={planta} />}
          <button type="button" onClick={() => navigate(`/diagramas/${dibujo.id}?sala=1`)} title="Pantalla para dejar fija en un monitor"
            className="inline-flex items-center gap-1 border border-border bg-background px-2.5 min-h-[30px] text-xs font-semibold tracking-wider text-muted-foreground hover:text-foreground hover:bg-accent"><Monitor className="h-3.5 w-3.5" />Sala de control</button>
          {puedeEditar && (
            <button type="button" onClick={() => setEditando(true)}
              className="inline-flex items-center gap-1 border border-border bg-background px-2.5 min-h-[30px] text-xs font-semibold tracking-wider text-muted-foreground hover:text-foreground hover:bg-accent"><Pencil className="h-3.5 w-3.5" />Editar</button>
          )}
        </div>
      </div>}
      <BarraAlarmas items={alarmas} onIr={irA} />
      <div ref={area} className="flex-1 min-h-0 border bg-card overflow-hidden">
        {dibujo.nodos.length === 0 ? (
          <div className="h-full flex items-center justify-center text-muted-foreground text-sm py-16">Este dibujo todavía no tiene elementos.</div>
        ) : (
          <UnifilarCtx.Provider value={{ vivos, res, colores, dibujos: data.dibujos, resultados }}>
            <ReactFlow key={dibujo.id} proOptions={SIN_MARCA} nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} colorMode={theme}
              nodesDraggable={false} nodesConnectable={false} elementsSelectable connectionMode={ConnectionMode.Loose}
              minZoom={0.1} maxZoom={3} fitView
              fitViewOptions={enfoque ? { nodes: [{ id: enfoque }], padding: 2, maxZoom: 1.5 } : { padding: 0.2 }}
              onNodeClick={(_, n) => { if (CLICABLES.includes(n.type ?? '')) setSel(n.id); else if (puedeManiobrar && n.type === 'seccionador') setManiobra(n.id) }}
              onPaneClick={() => setSel(null)} onInit={setRf}
              onMoveStart={ev => { if (ev) ultimaInteraccion.current = Date.now() }}>
              <Background />
              <Controls showInteractive={false} position="bottom-right" />
            </ReactFlow>
          </UnifilarCtx.Provider>
        )}
      </div>
      {nodoSel && <PanelEquipo nodo={nodoSel} vivos={vivos} onClose={() => setSel(null)} />}
      {nodoManiobra && <Maniobra nodo={nodoManiobra} dibujo={dibujo.id} nombre={nombreVisible(nodoManiobra, vivos.config) || 'Seccionador'} onClose={() => setManiobra(null)} />}
      </>}
    </div>
  )
}
