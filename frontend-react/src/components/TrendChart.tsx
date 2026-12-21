import { useState, useEffect, useRef, useContext, createContext, memo } from 'react'
import {
  ResponsiveContainer, LineChart, ComposedChart, Line, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceArea, ReferenceDot, Brush
} from 'recharts'
import { Card } from './ui/card'
import { ZoomIn, Search, Play, ChevronRight, ChevronLeft, Maximize2, X, Clock, Loader2, Download } from 'lucide-react'
import { descargarCSV, fechaTexto } from '../lib/csv'
import { downloadXlsx } from '../lib/xlsx'
import { filasGrafico, nombreExport } from '../lib/exportar'
import { ultimoValor } from '@/lib/stale'
import { useNow } from '@/lib/useNow'
import { guionSerie } from '@/lib/paleta'
import { Encabezado } from './dashboard/GadgetMarco'
import { createPortal } from 'react-dom'

// ¿El período de la página llega hasta ahora? Históricos lo pone en false con un rango pasado,
// para que la leyenda no marque como viejos datos que lo son a propósito.
export const TendenciaEnVivo = createContext(true)
// Duración fija del período de la página (ms), si la tiene: el selector del gráfico la nombra
// («Últ. 24 h») en vez de «Período de la página» y no repite ese preset.
export const PeriodoPagina = createContext<number | null>(null)

// Los colores de las series vienen de lib/paleta (cada vista elige fase, magnitud o serie).

// Botones de la cabecera: mismo alto y letra que el resto del portal
const BTN = 'inline-flex items-center gap-1 px-2 min-h-[26px] text-xs font-medium border border-border'
const BTN_ON = 'bg-foreground text-background'
const BTN_OFF = 'bg-background text-muted-foreground hover:text-foreground hover:bg-accent'

export interface SeriesDef {
  key: string
  label: string
  color: string
  line?: boolean  // en un gráfico apilado: línea (p.ej. Total) en vez de área
  dashed?: boolean // línea punteada (consignas)
}

interface TrendChartProps {
  title: string
  data: Record<string, number | string>[]
  series: SeriesDef[]
  unit?: string
  height?: number
  yDomain?: [number | 'auto', number | 'auto']
  brush?: boolean
  decimals?: number
  // Si se provee, el gráfico muestra su PROPIO selector de rango y trae sus
  // datos independientes (rango individual por gráfico).
  rangeFetch?: (from: string, to: string, windowSec: number) => Promise<Record<string, number | string>[]>
  // Línea escalonada (conteos/estados, ej. bombas en marcha) en vez de curva
  step?: boolean
  // Áreas apiladas (las series con `line` se dibujan como línea encima)
  stacked?: boolean
  yWidth?: number  // ancho del eje Y (unidades largas como m³/h)
  fill?: boolean   // ocupa el alto del contenedor (p.ej. al lado de otro panel)
  gadget?: string  // en un gadget del Dashboard: sin tarjeta ni título propios; este texto y los controles van al encabezado del marco
  leyenda?: boolean  // false: sin leyenda (el gadget ya dice el valor al lado); se ve en pantalla completa o si hay una serie oculta, para poder volver a mostrarla
  marca?: { ts: number; v: number; texto: string }  // punto señalado (p. ej. la máxima); no se ve si el zoom lo deja afuera
}

const RANGE_PRESETS: { key: string; label: string; ms: number }[] = [
  { key: 'global', label: 'Período de la página', ms: 0 },
  { key: '30m', label: '30 min', ms: 30 * 60_000 },
  { key: '1h', label: '1 h', ms: 3600_000 },
  { key: '6h', label: '6 h', ms: 6 * 3600_000 },
  { key: '12h', label: '12 h', ms: 12 * 3600_000 },
  { key: '24h', label: '24 h', ms: 24 * 3600_000 },
  { key: '48h', label: '48 h', ms: 48 * 3600_000 },
  { key: '7d', label: '7 días', ms: 7 * 86400_000 },
  { key: '30d', label: '30 días', ms: 30 * 86400_000 },
]
function presetToRange(ms: number) {
  const now = Date.now()
  return {
    from: new Date(now - ms).toISOString(),
    to: new Date(now).toISOString(),
    windowSec: Math.min(3600, Math.max(10, Math.round(ms / 1000 / 400))),
  }
}
export const refrescoPropio = (periodoMs: number) => Math.min(30 * 60_000, Math.max(60_000, Math.round(periodoMs / 400)))
function toLocalInput(ms: number) {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function pad(n: number) { return n.toString().padStart(2, '0') }

function fmtTime(ts: number) {
  const d = new Date(ts)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

// Eje X consciente del rango: si abarca días muestra fecha; si abarca minutos,
// HH:MM; si es de segundos, HH:MM:SS.
function makeAxisFmt(spanMs: number) {
  if (spanMs >= 36 * 3600_000) return (ts: number) => { const d = new Date(ts); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}` }
  if (spanMs >= 6 * 3600_000)  return (ts: number) => { const d = new Date(ts); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}h` }
  if (spanMs >= 3 * 60_000)    return (ts: number) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}` }
  return fmtTime
}

// Tooltip: fecha completa para no ambigüedad
function fmtFull(ts: number) {
  const d = new Date(ts)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

function getTickCount(dataLen: number) {
  if (dataLen <= 10) return dataLen
  if (dataLen <= 30) return 5
  return 6
}

function TickTiempo({ x, y, payload, fmt }: { x?: number; y?: number; payload?: { value: number }; fmt?: (ts: number) => string }) {
  if (x == null || y == null || payload == null) return null
  return (
    <text x={x} y={y + 12} textAnchor="middle" fontSize={10} fontFamily="JetBrains Mono, monospace" fill="hsl(var(--muted-foreground))">
      {(fmt ?? fmtTime)(payload.value)}
    </text>
  )
}

// Al costado del punto y hacia el centro del gráfico, para que no se corte en los bordes
function RotuloMarca({ viewBox, texto, izquierda }: { viewBox?: { x?: number; y?: number; width?: number; height?: number }; texto: string; izquierda: boolean }) {
  if (viewBox?.x == null || viewBox.y == null) return null
  const { x, y, width = 0, height = 0 } = viewBox
  return (
    <text x={x + (izquierda ? -6 : width + 6)} y={y + height / 2 + 3} textAnchor={izquierda ? 'end' : 'start'} fontSize={12} fill="hsl(var(--foreground))"
      stroke="hsl(var(--card))" strokeWidth={4} paintOrder="stroke">{texto}</text>
  )
}

// Consignas rayadas largas; el resto, trazo por índice (continuo, rayado, punteado) además del color
const trazo = (s: SeriesDef, i: number) => (s.dashed ? '10 4' : guionSerie(i))

function TrendChart({ title, data, series, unit, height = 200, yDomain, brush = true, decimals = 0, rangeFetch, step = false, stacked = false, yWidth = 55, fill = false, gadget, leyenda = true, marca }: TrendChartProps) {
  const Chart = stacked ? ComposedChart : LineChart
  const [refLeft, setRefLeft] = useState<number | null>(null)
  const [refRight, setRefRight] = useState<number | null>(null)
  const [selecting, setSelecting] = useState(false)
  const [xDomain, setXDomain] = useState<[number, number] | null>(null)
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [ovKey, setOvKey] = useState('global')
  const [ovData, setOvData] = useState<Record<string, number | string>[] | null>(null)
  const [ovLoading, setOvLoading] = useState(false)
  const [showBrush, setShowBrush] = useState(false)
  // En pantallas angostas (celular) arranca plegada para dejar el ancho al gráfico
  const [legendOpen, setLegendOpen] = useState(true)
  const [expanded, setExpanded] = useState(false)
  const [menuExp, setMenuExp] = useState(false)
  const expRef = useRef<HTMLDivElement>(null)

  // Menú EXPORTAR: cierra con clic afuera o Esc (en pantalla completa, el Esc cierra solo el menú)
  useEffect(() => {
    if (!menuExp) return
    const onDown = (e: MouseEvent) => { if (!expRef.current?.contains(e.target as Node)) setMenuExp(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setMenuExp(false) } }
    document.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey, true)
    return () => { document.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey, true) }
  }, [menuExp])
  const paginaEnVivo = useContext(TendenciaEnVivo)
  const periodoPagina = useContext(PeriodoPagina)
  const presetPagina = RANGE_PRESETS.find(p => p.ms !== 0 && p.ms === periodoPagina)
  const etiquetaGlobal = presetPagina ? `Últ. ${presetPagina.label}` : RANGE_PRESETS[0].label
  const ahora = useNow(15_000)  // reevalúa la antigüedad aunque no lleguen datos

  // En pantalla completa: cerrar con Esc
  useEffect(() => {
    if (!expanded) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setExpanded(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expanded])

  function goLive() {
    setOvKey('global'); setOvData(null); setXDomain(null); setShowBrush(false)
  }
  const [cFrom, setCFrom] = useState(() => toLocalInput(Date.now() - 24 * 3600_000))
  const [cTo, setCTo] = useState(() => toLocalInput(Date.now()))

  async function pickRange(key: string) {
    setOvKey(key)
    setXDomain(null)
    if (key === 'custom') return  // muestra los inputs de fecha; espera "Aplicar"
    const preset = RANGE_PRESETS.find(p => p.key === key)
    if (!rangeFetch || !preset || preset.ms === 0) { setOvData(null); return }
    setOvLoading(true)
    try {
      const { from, to, windowSec } = presetToRange(preset.ms)
      setOvData(await rangeFetch(from, to, windowSec))
    } catch { /* ignore */ } finally { setOvLoading(false) }
  }

  // Período propio (no personalizado): se vuelve a leer para seguir al día, cada un punto del
  // gráfico (~1/400 del período): 1 min hasta 6 h, 3,6 min en 24 h, 30 min como mucho (7 y 30 días).
  // rangeFetch va por ref: el padre lo recrea en cada render y reiniciaría el intervalo.
  const fetchRef = useRef(rangeFetch)
  fetchRef.current = rangeFetch
  useEffect(() => {
    const preset = RANGE_PRESETS.find(p => p.key === ovKey)
    if (!preset || preset.ms === 0 || xDomain || showBrush) return
    const id = setInterval(() => {
      const f = fetchRef.current
      if (!f) return
      const { from, to, windowSec } = presetToRange(preset.ms)
      f(from, to, windowSec).then(setOvData).catch(() => { /* se mantiene lo último */ })
    }, refrescoPropio(preset.ms))
    return () => clearInterval(id)
  }, [ovKey, xDomain, showBrush])

  async function applyCustom() {
    if (!rangeFetch) return
    const s = new Date(cFrom).getTime(), e = new Date(cTo).getTime()
    if (isNaN(s) || isNaN(e) || e <= s) return
    setXDomain(null)
    setOvLoading(true)
    try {
      const windowSec = Math.min(3600, Math.max(10, Math.round((e - s) / 1000 / 400)))
      setOvData(await rangeFetch(new Date(s).toISOString(), new Date(e).toISOString(), windowSec))
    } catch { /* ignore */ } finally { setOvLoading(false) }
  }

  const baseData = ovData ?? data
  const displayData = xDomain
    ? baseData.filter(d => (d.ts as number) >= xDomain[0] && (d.ts as number) <= xDomain[1])
    : baseData

  function exportar(ext: 'csv' | 'xlsx') {
    setMenuExp(false)
    const { headers, rows } = filasGrafico(displayData, series.filter(s => !hidden.has(s.key)), unit)
    const nombre = nombreExport(title, new Date(), ext)
    if (ext === 'csv') return descargarCSV(nombre, headers, rows)
    downloadXlsx(nombre, [{ name: title.slice(0, 31) || 'Datos', headers, rows: rows.map(([d, ...v]) => [fechaTexto(d as Date), ...(v as (number | null)[])]) }])
  }

  const spanMs = displayData.length > 1
    ? (displayData[displayData.length - 1].ts as number) - (displayData[0].ts as number)
    : 0
  const axisFmt = makeAxisFmt(spanMs)

  function toggleSeries(key: string) {
    setHidden(prev => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
  }

  function onMouseDown(e: { activeLabel?: string | number }) {
    const val = e?.activeLabel != null ? Number(e.activeLabel) : null
    if (val == null || isNaN(val)) return
    setRefLeft(val)
    setRefRight(null)
    setSelecting(true)
  }

  function onMouseMove(e: { activeLabel?: string | number }) {
    if (!selecting) return
    const val = e?.activeLabel != null ? Number(e.activeLabel) : null
    if (val == null || isNaN(val)) return
    setRefRight(val)
  }

  function onMouseUp() {
    if (!selecting) return
    setSelecting(false)
    if (refLeft != null && refRight != null && refLeft !== refRight) {
      const [l, r] = refLeft < refRight ? [refLeft, refRight] : [refRight, refLeft]
      setXDomain([l, r])
    }
    setRefLeft(null)
    setRefRight(null)
  }

  function resetZoom() {
    setXDomain(null)
    setRefLeft(null)
    setRefRight(null)
    setSelecting(false)
  }

  // Leyenda: sin dato fresco, «—». Solo cuando el gráfico sigue al presente
  // (período propio «Últ. …» o el de la página si está en vivo); Analizar o un rango fijo no se marcan.
  const enVivo = !showBrush && ovKey !== 'custom' && (ovKey !== 'global' || paginaEnVivo)
  const lastVal = (key: string) => ultimoValor(baseData, key, enVivo ? ahora : null)

  // En un gadget angosto quedan solo los íconos (el botón lleva `title`)
  const rotulo = (t: string) => <span className="@max-lg:hidden">{t}</span>
  const enMarco = gadget !== undefined && !expanded
  const controles = (
    <div className={`flex items-center gap-1.5 ${enMarco ? 'shrink-0' : '@max-lg:w-full @max-lg:flex-wrap'}`}>
      {xDomain && (
        <button onClick={resetZoom} title="Restablecer zoom" className={`${BTN} ${BTN_OFF}`}>
          <ZoomIn className="h-3 w-3" />{rotulo('Sin zoom')}
        </button>
      )}
      {/* Período propio de este gráfico (o el de la página); resaltado cuando difiere de la página */}
      {rangeFetch && (
        <label className="inline-flex items-center gap-1" title="Período de este gráfico">
          <Clock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
          <select value={ovKey} onChange={(e) => pickRange(e.target.value)} aria-label="Período de este gráfico"
            className={`hlc-desplegable w-auto min-h-[26px] text-xs ${ovKey === 'global' ? 'text-muted-foreground' : 'border-2 border-(--hlc-texto)'}`}>
            {RANGE_PRESETS.filter(p => p.ms === 0 || p.ms !== periodoPagina).map(p => (
              <option key={p.key} value={p.key}>{p.key !== 'global' ? `Últ. ${p.label}` : etiquetaGlobal}</option>
            ))}
            <option value="custom">Personalizado…</option>
          </select>
        </label>
      )}
      {/* Modo: En vivo (sigue los datos) / Analizar (rango y barra de navegación) */}
      <div role="group" aria-label="Modo del gráfico" className="inline-flex border border-border">
        <button onClick={goLive} aria-pressed={!showBrush} title="Tiempo real (datos vivos)"
          className={`${BTN} border-0 ${!showBrush ? BTN_ON : BTN_OFF}`}>
          <Play className="h-3 w-3" />{rotulo('En vivo')}
        </button>
        <button onClick={() => setShowBrush(true)} aria-pressed={showBrush} title="Analizar: selector de rango + barra de navegación"
          className={`${BTN} border-0 ${showBrush ? BTN_ON : BTN_OFF}`}>
          <Search className="h-3 w-3" />{rotulo('Analizar')}
        </button>
      </div>
      {/* juntos a la derecha: el menú de exportar abre hacia la izquierda */}
      <div className="ml-auto flex items-center gap-1.5">
      {displayData.length > 0 && (
        <div ref={expRef} className="relative">
          <button onClick={() => setMenuExp(v => !v)} aria-haspopup="menu" aria-expanded={menuExp}
            title="Exportar (CSV/XLSX) los puntos que se ven en el gráfico" aria-label="Exportar datos del gráfico"
            className={`${BTN} ${menuExp ? BTN_ON : BTN_OFF} px-1.5`}>
            <Download className="h-3.5 w-3.5" />
          </button>
          {menuExp && (
            <div role="menu" className="absolute right-0 top-full mt-1 z-20 flex flex-col min-w-[96px] border border-border bg-background">
              {(['csv', 'xlsx'] as const).map(ext => (
                <button key={ext} role="menuitem" onClick={() => exportar(ext)}
                  className={`${BTN} border-0 ${BTN_OFF} justify-start`}>
                  {ext.toUpperCase()}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <button onClick={() => setExpanded(v => !v)} title={expanded ? 'Salir de pantalla completa (Esc)' : 'Pantalla completa'}
        aria-label={expanded ? 'Salir de pantalla completa' : 'Pantalla completa'} className={`${BTN} ${BTN_OFF} px-1.5`}>
        {expanded ? <X className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
      </button>
      {ovLoading && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" aria-label="Cargando" />}
      </div>
    </div>
  )

  const tarjeta = (
    <Card className={`@container ${expanded ? 'p-4 fixed inset-0 z-50 rounded-none flex flex-col overflow-auto' : enMarco ? 'h-[220px] border-0! flex flex-col md:h-full' : fill ? 'p-4 h-full flex flex-col' : 'p-4'}`}>
      {enMarco ? <Encabezado contexto={gadget} acciones={controles} /> : (
        <div className="flex flex-wrap items-center justify-between mb-3 gap-x-2 gap-y-1.5">
          <h3 className="text-xs font-bold tracking-widest uppercase @max-lg:w-full">{title}</h3>
          {controles}
        </div>
      )}

      {rangeFetch && ovKey === 'custom' && (
        <div className="flex flex-wrap items-end gap-2 mb-2 p-2 bg-muted/40 border border-border">
          <label className="text-[11px] text-muted-foreground flex flex-col gap-1">
            Desde
            <input type="datetime-local" value={cFrom} onChange={e => setCFrom(e.target.value)}
              className="text-xs border border-border bg-background px-2 min-h-[28px] font-mono text-foreground" />
          </label>
          <label className="text-[11px] text-muted-foreground flex flex-col gap-1">
            Hasta
            <input type="datetime-local" value={cTo} onChange={e => setCTo(e.target.value)}
              className="text-xs border border-border bg-background px-2 min-h-[28px] font-mono text-foreground" />
          </label>
          <button onClick={applyCustom}
            className="hlc-btn hlc-btn--primario">
            Aplicar
          </button>
        </div>
      )}

      <div className={`flex gap-3 items-stretch @max-lg:flex-col @max-lg:gap-2 ${expanded || fill || enMarco ? 'flex-1 min-h-0' : ''}`} style={fill && !expanded ? { minHeight: height } : undefined}>
      <div className={`min-w-0 ${expanded || fill || enMarco ? 'flex-1 min-h-0' : '@lg:flex-1'}`}>
      <ResponsiveContainer key={expanded ? 'fs' : 'n'} width="100%" height={expanded || fill || enMarco ? '100%' : height}>
        <Chart
          data={displayData}
          margin={{ top: marca ? 8 : 2, right: 30, left: -4, bottom: 0 }}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          style={{ userSelect: 'none', cursor: selecting ? 'col-resize' : 'crosshair' }}
        >
          {/* Grilla solo horizontal y tenue: los datos mandan */}
          <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeOpacity={0.9} />
          <XAxis
            dataKey="ts"
            type="number"
            scale="time"
            domain={['dataMin', 'dataMax']}
            tickFormatter={axisFmt}
            tick={<TickTiempo fmt={axisFmt} />}
            tickCount={getTickCount(displayData.length)}
            height={24}
            minTickGap={18}
            interval="preserveStartEnd"
            stroke="hsl(var(--border))"
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: 'hsl(var(--muted-foreground))' }}
            domain={yDomain ?? ['auto', 'auto']}
            allowDecimals={decimals > 0}
            tickFormatter={(v) => (typeof v === 'number' ? v.toFixed(decimals) : v)}
            width={yWidth}
            axisLine={false}
            tickLine={false}
          />
          {!selecting && (
            <Tooltip
              labelFormatter={(v) => fmtFull(v as number)}
              formatter={(v, name) => [`${Number(v).toFixed(decimals)} ${unit ?? ''}`, String(name ?? '')]}
              itemSorter={(it) => -(Number(it.value) || 0)}
              cursor={{ stroke: 'hsl(var(--muted-foreground))', strokeWidth: 1, strokeDasharray: '3 3' }}
              contentStyle={{ fontSize: 11, borderRadius: 2, padding: '6px 8px', background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', color: 'hsl(var(--popover-foreground))', fontFamily: 'JetBrains Mono, monospace' }}
              labelStyle={{ fontFamily: 'Inter, sans-serif', fontWeight: 600, marginBottom: 2 }}
              itemStyle={{ color: 'inherit', padding: 0 }}
            />
          )}
          {series.map((s, i) => stacked && !s.line ? (
            <Area
              key={s.key}
              type={step ? 'stepAfter' : 'monotone'}
              dataKey={s.key}
              name={s.label}
              stackId="stack"
              stroke={s.color}
              fill={s.color}
              fillOpacity={0.45}
              strokeWidth={1.2}
              isAnimationActive={false}
              hide={hidden.has(s.key)}
            />
          ) : (
            <Line
              key={s.key}
              type={step ? 'stepAfter' : 'monotone'}
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeDasharray={trazo(s, i)}
              dot={false}
              activeDot={{ r: 3, strokeWidth: 0 }}
              strokeWidth={1.6}
              isAnimationActive={false}
              connectNulls
              hide={hidden.has(s.key)}
            />
          ))}
          {marca && displayData.length > 1 && marca.ts >= Number(displayData[0].ts) && marca.ts <= Number(displayData[displayData.length - 1].ts) && (
            <ReferenceDot x={marca.ts} y={marca.v} r={4} fill={series[0].color} stroke="hsl(var(--card))" strokeWidth={2}
              label={<RotuloMarca texto={marca.texto} izquierda={marca.ts - Number(displayData[0].ts) > spanMs / 2} />} />
          )}
          {selecting && refLeft != null && refRight != null && (
            <ReferenceArea
              x1={Math.min(refLeft, refRight)}
              x2={Math.max(refLeft, refRight)}
              strokeOpacity={0.3}
              fill="hsl(var(--primary))"
              fillOpacity={0.15}
            />
          )}
          {brush && showBrush && baseData.length > 1 && (
            <Brush
              dataKey="ts"
              height={20}
              tickFormatter={fmtTime}
              travellerWidth={6}
              fill="transparent"
              stroke="currentColor"
              strokeOpacity={0.2}
            />
          )}
        </Chart>
      </ResponsiveContainer>
      </div>

      {/* Leyenda con mediciones instantáneas: a la derecha y colapsable; en un gráfico angosto, abajo y siempre a la vista */}
      {(leyenda || !enMarco || hidden.size > 0) && <div className="shrink-0 self-stretch flex items-start border-l pl-2 @max-lg:border-l-0 @max-lg:border-t @max-lg:pl-0 @max-lg:pt-1.5">
        <button
          onClick={() => setLegendOpen(v => !v)}
          className="@max-lg:hidden shrink-0 self-center border border-border text-muted-foreground hover:text-foreground hover:bg-accent p-0.5"
          title={legendOpen ? 'Ocultar leyenda' : 'Mostrar leyenda'}
          aria-label={legendOpen ? 'Ocultar leyenda' : 'Mostrar leyenda'}
        >
          {legendOpen ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
          <div className={`w-52 self-center flex-col gap-1 max-h-[260px] overflow-y-auto scrollbar-thin pr-0.5 pl-2 @max-lg:flex @max-lg:w-full ${enMarco ? '@max-lg:max-h-[72px]' : '@max-lg:max-h-[140px]'} @max-lg:flex-row @max-lg:flex-wrap @max-lg:gap-x-3 @max-lg:pl-0 ${legendOpen ? 'flex' : 'hidden'}`}>
            {series.map((s, i) => {
              const isHidden = hidden.has(s.key)
              const v = lastVal(s.key)
              return (
                <button
                  key={s.key}
                  onClick={() => toggleSeries(s.key)}
                  className={`flex items-center gap-1.5 text-left w-full min-w-0 text-xs transition-opacity @max-lg:w-auto ${enMarco ? '' : 'max-md:min-h-11 pointer-coarse:min-h-11'}`}
                  style={{ opacity: isHidden ? 0.4 : 1 }}
                  title={`${isHidden ? 'Mostrar' : 'Ocultar'} ${s.label}`}
                >
                  <svg width="18" height="6" aria-hidden="true" className="shrink-0"><line x1="0" y1="3" x2="18" y2="3" stroke={s.color} strokeWidth="2" strokeDasharray={trazo(s, i)} /></svg>
                  <span className="font-mono font-medium tabular-nums shrink-0 min-w-18 text-right @max-lg:min-w-0" style={v == null ? { color: 'var(--bar-stale)' } : undefined}>
                    {v == null ? '—' : `${v.toFixed(decimals)}${unit ? ' ' + unit : ''}`}
                  </span>
                  <span className="text-muted-foreground truncate">{s.label}</span>
                </button>
              )
            })}
          </div>
      </div>}
      </div>
    </Card>
  )
  // En un gadget, un ancestro `@container` encierra lo `fixed` (Chrome < 129): va al body. El div evita que la celda quede vacía y se oculte
  return gadget !== undefined && expanded ? <><div />{createPortal(tarjeta, document.body)}</> : tarjeta
}

// Solo se redibuja si cambian los datos o cómo se dibujan. rangeFetch no cuenta (el padre lo
// recrea en cada render y el gráfico lo lee por ref) y series/yDomain se comparan por valor
// (suelen venir como literales). Sin esto, cada dato en vivo redibujaba todos los gráficos.
function igualSeries(a: SeriesDef[], b: SeriesDef[]) {
  return a.length === b.length && a.every((s, i) => s.key === b[i].key && s.label === b[i].label && s.color === b[i].color && s.line === b[i].line && s.dashed === b[i].dashed)
}
export function igualesProps(a: TrendChartProps, b: TrendChartProps) {
  for (const k of Object.keys({ ...a, ...b }) as (keyof TrendChartProps)[]) {
    if (k === 'rangeFetch') { if (!a.rangeFetch !== !b.rangeFetch) return false; continue }
    if (k === 'series') { if (!igualSeries(a.series, b.series)) return false; continue }
    if (k === 'yDomain') { if (a.yDomain?.[0] !== b.yDomain?.[0] || a.yDomain?.[1] !== b.yDomain?.[1]) return false; continue }
    if (a[k] !== b[k]) return false
  }
  return true
}
export default memo(TrendChart, igualesProps)
