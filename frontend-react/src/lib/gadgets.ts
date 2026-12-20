// Catálogo de gadgets del Dashboard y saneo del layout (puro, sin React ni store).
import { sanearGauges } from './gauges'

// Grilla de 12 columnas × filas de 120 px (v2). v1 guardaba solo el ancho, en 4, 6, 8 o 12: se migra al leer.
export type Ancho = 3 | 6 | 9 | 12
export type Alto = 1 | 2 | 3 | 4
export type Tamano = { ancho: Ancho; alto: Alto }
export type TipoGadget = 'alarmas' | 'kpis' | 'bombas' | 'medidor' | 'generadores' | 'tendencia' | 'misGrafico' | 'gauges' | 'costo' | 'bomba' | 'caudales'
  | 'diagrama' | 'comunicaciones' | 'demanda' | 'regulRecos'
export type ItemGadget = { id: string; tipo: TipoGadget; ancho: Ancho; alto: Alto; opciones?: Record<string, unknown> }
export type Layout = { v: 2; items: ItemGadget[] }
export type LayoutV1 = { v: 1; items: { id?: unknown; tipo?: unknown; ancho?: unknown; opciones?: unknown }[] }
const ANCHOS: readonly Ancho[] = [3, 6, 9, 12]
const ALTOS: readonly Alto[] = [1, 2, 3, 4]

export const KPI_IDS = ['motores', 'potencia', 'caudal', 'energia', 'kwhL', 'frecuencia', 'perdida'] as const

export const PERIODOS_COSTO = ['hoy', 'ayer', '7d', 'mes', 'mes_anterior'] as const
export const INDICADORES_COSTO = ['costo', 'kwh', 'porLitro', 'franjas'] as const
export const CAMPOS_BOMBA = ['estado', 'corriente', 'potencia', 'frecuencia', 'horas', 'energia'] as const
export const COLUMNAS_CAUDAL = ['caudal', 'total', 'estado'] as const
export const MAX_TITULO = 40

export type CtxGadgets = {
  hasModule: (m: string) => boolean
  medidores: string[]
  sitios: string[] // nombres de sitio (sin el grupo null)
  graficos: string[]
}

type Entrada = {
  titulo: string
  min: Tamano
  defecto: Tamano
  modulo?: string
  multiple: boolean
  sanear: (o: unknown, ctx: CtxGadgets) => Record<string, unknown>
}

const obj = (o: unknown): Record<string, unknown> =>
  o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, unknown>) : {}

// Subconjunto válido en el orden del catálogo; vacío o inválido = el defecto
const subconjunto = <T extends string>(v: unknown, todos: readonly T[], defecto: readonly T[]): T[] => {
  const r = Array.isArray(v) ? todos.filter((x) => v.includes(x)) : []
  return r.length ? r : [...defecto]
}
// Lista de nombres (equipos que pueden no existir más: se conservan y el gadget los omite); null = todos
const nombres = (v: unknown): string[] | null => {
  const r = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x !== '').map((x) => x.slice(0, 80)) : []
  return r.length ? r : null
}

export const CATALOGO: Record<TipoGadget, Entrada> = {
  alarmas: { titulo: 'Alarmas activas', min: { ancho: 6, alto: 1 }, defecto: { ancho: 12, alto: 2 }, multiple: false, sanear: () => ({}) },
  kpis: {
    titulo: 'Indicadores',
    min: { ancho: 3, alto: 1 },
    defecto: { ancho: 12, alto: 1 },
    multiple: false,
    sanear: (o) => {
      const oc = obj(o).ocultos
      const ocultos = Array.isArray(oc) ? KPI_IDS.filter((k) => oc.includes(k)) : []
      return { ocultos }
    },
  },
  bombas: {
    titulo: 'Bombas por sitio',
    min: { ancho: 3, alto: 1 },
    defecto: { ancho: 6, alto: 3 },
    multiple: false,
    sanear: (o, ctx) => {
      const s = obj(o).sitios
      const sitios = Array.isArray(s) ? s.filter((x): x is string => typeof x === 'string' && ctx.sitios.includes(x)) : []
      return { sitios: sitios.length ? sitios : null }
    },
  },
  medidor: {
    titulo: 'Medidor',
    min: { ancho: 3, alto: 1 },
    defecto: { ancho: 6, alto: 2 },
    modulo: 'medidores',
    multiple: true,
    sanear: (o, ctx) => {
      const m = obj(o).medidor
      return { medidor: typeof m === 'string' && ctx.medidores.includes(m) ? m : null }
    },
  },
  generadores: {
    titulo: 'Generadores',
    min: { ancho: 3, alto: 1 },
    defecto: { ancho: 6, alto: 2 },
    modulo: 'generadores',
    multiple: false,
    sanear: () => ({}),
  },
  tendencia: {
    titulo: 'Tendencia',
    min: { ancho: 3, alto: 1 },
    defecto: { ancho: 9, alto: 2 },
    multiple: true,
    sanear: (o, ctx) => {
      const { magnitud, ventanaH } = obj(o)
      return {
        magnitud: magnitud === 'caudal' && ctx.hasModule('caudales') ? 'caudal' : 'potencia',
        ventanaH: ventanaH === 6 || ventanaH === 24 ? ventanaH : 1,
      }
    },
  },
  misGrafico: {
    titulo: 'Mis gráficos',
    min: { ancho: 3, alto: 2 },
    defecto: { ancho: 6, alto: 2 },
    multiple: true,
    // se conserva el id aunque ya no exista: el gadget avisa «Este gráfico ya no existe.»
    sanear: (o) => {
      const g = obj(o).grafico
      return { grafico: typeof g === 'string' ? g : '' }
    },
  },
  gauges: {
    titulo: 'Gauges',
    min: { ancho: 3, alto: 1 },
    defecto: { ancho: 3, alto: 2 },
    multiple: true,
    // equipos que ya no existen se conservan: el gauge muestra «—»
    sanear: (o) => {
      const { estilo, tamano } = obj(o)
      return {
        gauges: sanearGauges(obj(o).gauges),
        estilo: estilo === 'linea' ? 'linea' : 'arco',
        tamano: tamano === 'S' || tamano === 'L' ? tamano : 'M',
      }
    },
  },
  costo: {
    titulo: 'Costo de energía',
    min: { ancho: 3, alto: 1 },
    defecto: { ancho: 3, alto: 2 },
    multiple: true,
    sanear: (o, ctx) => {
      const { periodos, indicadores, sitios } = obj(o)
      const s = Array.isArray(sitios) ? sitios.filter((x): x is string => typeof x === 'string' && ctx.sitios.includes(x)) : []
      return {
        periodos: subconjunto(periodos, PERIODOS_COSTO, ['hoy', 'mes']),
        indicadores: subconjunto(indicadores, INDICADORES_COSTO, ['costo', 'porLitro']),
        sitios: s.length ? s : null,
      }
    },
  },
  bomba: {
    titulo: 'Bomba',
    min: { ancho: 3, alto: 2 },
    defecto: { ancho: 3, alto: 2 },
    multiple: true,
    // una bomba que ya no existe se conserva: el gadget avisa «Esta bomba ya no existe.»
    sanear: (o) => {
      const { bomba, vista, campos } = obj(o)
      return {
        bomba: typeof bomba === 'string' ? bomba.slice(0, 80) : '',
        vista: vista === 'compacta' ? 'compacta' : 'completa',
        campos: subconjunto(campos, CAMPOS_BOMBA, CAMPOS_BOMBA),
      }
    },
  },
  diagrama: { titulo: 'Diagrama unifilar', min: { ancho: 6, alto: 2 }, defecto: { ancho: 6, alto: 4 }, modulo: 'unifilar', multiple: false, sanear: () => ({}) },
  comunicaciones: { titulo: 'Comunicaciones', min: { ancho: 3, alto: 1 }, defecto: { ancho: 6, alto: 2 }, modulo: 'comunicaciones', multiple: false, sanear: () => ({}) },
  demanda: { titulo: 'Demanda y energía', min: { ancho: 3, alto: 1 }, defecto: { ancho: 6, alto: 2 }, modulo: 'medidores', multiple: false, sanear: () => ({}) },
  regulRecos: { titulo: 'Reguladores y reconectadores', min: { ancho: 6, alto: 2 }, defecto: { ancho: 6, alto: 2 }, modulo: 'unifilar', multiple: false, sanear: () => ({}) },
  caudales: {
    titulo: 'Caudales',
    min: { ancho: 6, alto: 2 },
    defecto: { ancho: 6, alto: 2 },
    modulo: 'caudales',
    multiple: true,
    sanear: (o) => {
      const { caudalimetros, columnas, unidad } = obj(o)
      return {
        caudalimetros: nombres(caudalimetros),
        columnas: subconjunto(columnas, COLUMNAS_CAUDAL, COLUMNAS_CAUDAL),
        unidad: unidad === 'm3h' ? 'm3h' : 'lps',
      }
    },
  },
}

// Versión chica (3 columnas): hasta qué alto la usa cada tipo. Con 1 fila, número y nota; con 2, suma un detalle.
// Costo, Demanda y Tendencia en 3 × 2 siguen con su contenido completo.
const CHICO_HASTA: Partial<Record<TipoGadget, 1 | 2>> = { bombas: 2, medidor: 2, generadores: 2, comunicaciones: 2, tendencia: 1, costo: 1, demanda: 1 }
export const versionChica = (it: Pick<ItemGadget, 'tipo' | 'ancho' | 'alto'>): 0 | 1 | 2 =>
  it.ancho === 3 && it.alto <= (CHICO_HASTA[it.tipo] ?? 0) ? (it.alto as 1 | 2) : 0

// Título propio de cualquier gadget (vacío = el del catálogo)
export const tituloPropio = (o: unknown): string => {
  const t = obj(o).titulo
  return typeof t === 'string' ? t.trim().slice(0, MAX_TITULO) : ''
}

export const DEFECTO_CODIGO: Layout = {
  v: 2,
  items: [
    { id: 'alarmas', tipo: 'alarmas', ancho: 12, alto: 2 },
    { id: 'kpis', tipo: 'kpis', ancho: 12, alto: 1 },
    { id: 'bombas', tipo: 'bombas', ancho: 6, alto: 3 },
    { id: 'medidor', tipo: 'medidor', ancho: 6, alto: 3 },
  ],
}

// Grilla de 12 × 120 px. `dense` (lo de abajo sube a los huecos) solo al mirar: al personalizar, lo que se ve
// tiene que seguir el orden de la lista, que es el que usan ▲▼, el arrastre con teclado y los avisos.
export const grillaDashboard = (editando: boolean) =>
  `grid grid-cols-12 gap-2 md:auto-rows-[120px]${editando ? '' : ' md:grid-flow-row-dense'}`

// Redondea al paso de la grilla (3 columnas o 1 fila) dentro de [min, máximo]
export function encastrar(n: number, eje: 'ancho', min: number): Ancho
export function encastrar(n: number, eje: 'alto', min: number): Alto
export function encastrar(n: number, eje: 'ancho' | 'alto', min: number): Ancho | Alto {
  const [paso, max] = eje === 'ancho' ? [3, 12] : [1, 4]
  return Math.min(max, Math.max(min, Math.round(n / paso) * paso)) as Ancho | Alto
}

// v1 → v2: 4→3, 6→6, 8→9, 12→12 y el alto por defecto del tipo (tipos desconocidos los descarta el saneo)
const ANCHO_V1: Record<number, Ancho> = { 4: 3, 6: 6, 8: 9, 12: 12 }
export function migrarV1(l: LayoutV1): Layout {
  return {
    v: 2,
    items: l.items.map((x) => {
      const it = obj(x)
      const c = Object.prototype.hasOwnProperty.call(CATALOGO, it.tipo as string) ? CATALOGO[it.tipo as TipoGadget] : null
      return { ...it, ancho: ANCHO_V1[it.ancho as number] ?? c?.defecto.ancho, alto: c?.defecto.alto } as ItemGadget
    }),
  }
}

const idNuevo = (tipo: string) => `${tipo}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export function nuevoItem(tipo: TipoGadget): ItemGadget {
  const c = CATALOGO[tipo]
  // ctx vacío a propósito: solo queremos los valores por defecto de las opciones
  return { id: idNuevo(tipo), tipo, ...c.defecto, opciones: c.sanear(undefined, { hasModule: () => false, medidores: [], sitios: [], graficos: [] }) }
}

export function sanearLayout(l: unknown, ctx: CtxGadgets): Layout {
  const items: ItemGadget[] = []
  if (!valido(l)) return { v: 2, items }
  const raw = obj(l).v === 1 ? migrarV1(l as LayoutV1) : (l as Layout)
  const ids = new Set<string>()
  const tipos = new Set<string>()
  for (const x of raw.items) {
    const it = obj(x)
    const tipo = it.tipo as TipoGadget
    if (typeof tipo !== 'string' || !Object.prototype.hasOwnProperty.call(CATALOGO, tipo)) continue
    const c = CATALOGO[tipo]
    if (c.modulo && !ctx.hasModule(c.modulo)) continue
    if (!c.multiple && tipos.has(tipo)) continue
    tipos.add(tipo)
    let id = typeof it.id === 'string' && it.id ? it.id : idNuevo(tipo)
    while (ids.has(id)) id = idNuevo(tipo)
    ids.add(id)
    // tamaño inválido = el defecto; menor que el mínimo = el mínimo
    const ancho = Math.max(ANCHOS.includes(it.ancho as Ancho) ? (it.ancho as Ancho) : c.defecto.ancho, c.min.ancho) as Ancho
    const alto = Math.max(ALTOS.includes(it.alto as Alto) ? (it.alto as Alto) : c.defecto.alto, c.min.alto) as Alto
    const titulo = tituloPropio(it.opciones)
    items.push({ id, tipo, ancho, alto, opciones: { ...c.sanear(it.opciones, ctx), ...(titulo ? { titulo } : {}) } })
  }
  return { v: 2, items }
}

// Un layout guardado malformado no debe dejar el Dashboard en blanco: cae al siguiente.
function valido(l: unknown) {
  const r = obj(l)
  return (r.v === 1 || r.v === 2) && Array.isArray(r.items)
}

// Sitios configurados (no solo los que ya reportaron por MQTT)
export const sitiosConfig = (devices: readonly { site?: string }[]): string[] =>
  [...new Set(devices.map((d) => d.site?.trim()).filter(Boolean))] as string[]

// Los Mis gráficos son personales: no van en el predeterminado que ven los demás
export const paraPredeterminado = (l: Layout): Layout => ({ ...l, items: l.items.filter((x) => x.tipo !== 'misGrafico') })

export const layoutEfectivo = (usuario: Layout | null, defecto: Layout | null, ctx: CtxGadgets): Layout =>
  sanearLayout(valido(usuario) ? usuario : valido(defecto) ? defecto : DEFECTO_CODIGO, ctx)

export function moverA(l: Layout, desde: number, hasta: number): Layout {
  const n = l.items.length
  if (desde === hasta || desde < 0 || hasta < 0 || desde >= n || hasta >= n) return l
  const items = [...l.items]
  items.splice(hasta, 0, items.splice(desde, 1)[0])
  return { ...l, items }
}

export function mover(l: Layout, id: string, delta: -1 | 1): Layout {
  const i = l.items.findIndex((x) => x.id === id)
  return i < 0 ? l : moverA(l, i, i + delta)
}

// Catálogo para «AGREGAR GADGET»: sin licencia no aparecen; los no múltiples ya presentes (y Mis gráficos sin gráficos), deshabilitados
export const disponiblesParaAgregar = (l: Layout, ctx: CtxGadgets): { tipo: TipoGadget; deshabilitado: boolean }[] =>
  (Object.keys(CATALOGO) as TipoGadget[])
    .filter((tipo) => !CATALOGO[tipo].modulo || ctx.hasModule(CATALOGO[tipo].modulo!))
    .map((tipo) => ({
      tipo,
      deshabilitado: (!CATALOGO[tipo].multiple && l.items.some((x) => x.tipo === tipo)) || (tipo === 'misGrafico' && ctx.graficos.length === 0),
    }))

// Arrastre con teclado: id vecino en el orden actual según la flecha (null en los extremos o si no corresponde)
export function vecinoPorTecla(ids: readonly string[], actual: string, code: string): string | null {
  const d = code === 'ArrowRight' || code === 'ArrowDown' ? 1 : code === 'ArrowLeft' || code === 'ArrowUp' ? -1 : 0
  const i = ids.indexOf(actual)
  return d && i >= 0 ? (ids[i + d] ?? null) : null
}
