import { describe, it, expect } from 'vitest'
import { sanearLayout, layoutEfectivo, mover, moverA, nuevoItem, disponiblesParaAgregar, vecinoPorTecla, paraPredeterminado, sitiosConfig, migrarV1, encastrar, grillaDashboard, CATALOGO, DEFECTO_CODIGO, versionChica, type CtxGadgets, type ItemGadget, type Layout } from './gadgets'

const ctx = (extra: Partial<CtxGadgets> = {}, mods: string[] = ['medidores', 'caudales']): CtxGadgets => ({
  hasModule: (m) => mods.includes(m),
  medidores: ['M1', 'M2'],
  sitios: ['A', 'B'],
  graficos: ['g1'],
  ...extra,
})
// La mayoría de los casos parte de un layout v1 guardado: así también se prueba la migración
const L = (items: unknown[]) => ({ v: 1, items })
const L2 = (items: unknown[]) => ({ v: 2, items })

describe('sanearLayout', () => {
  it('descarta tipos desconocidos y entradas inválidas', () => {
    expect(sanearLayout(L([{ id: 'x', tipo: 'nope', ancho: 4 }]), ctx()).items).toEqual([])
    expect(sanearLayout(null, ctx()).items).toEqual([])
    expect(sanearLayout({ v: 3, items: [{ id: 'k', tipo: 'kpis', ancho: 12, alto: 1 }] }, ctx()).items).toEqual([])
  })

  it('descarta sin licencia y anula medidor inexistente', () => {
    const it = { id: 'm', tipo: 'medidor', ancho: 4, opciones: { medidor: 'M1' } }
    expect(sanearLayout(L([it]), ctx({}, [])).items).toEqual([])
    const r = sanearLayout(L([{ ...it, opciones: { medidor: 'ZZ' } }]), ctx())
    expect(r.items[0].opciones).toEqual({ medidor: null })
  })

  it('no múltiples: queda el primero; múltiples: ambos', () => {
    const k = (id: string) => ({ id, tipo: 'kpis', ancho: 12 })
    const t = (id: string) => ({ id, tipo: 'tendencia', ancho: 6 })
    expect(sanearLayout(L([k('a'), k('b')]), ctx()).items.map((i) => i.id)).toEqual(['a'])
    expect(sanearLayout(L([t('a'), t('b')]), ctx()).items.map((i) => i.id)).toEqual(['a', 'b'])
  })

  it('un tamaño menor que el mínimo sube al mínimo; uno inválido vuelve al defecto', () => {
    const r = sanearLayout(L2([{ id: 'b', tipo: 'caudales', ancho: 3, alto: 1 }, { id: 'k', tipo: 'kpis', ancho: 7, alto: 9 }]), ctx())
    expect(r.items.map((i) => [i.ancho, i.alto])).toEqual([[6, 2], [12, 1]])
  })

  it('acepta v1 y v2 y devuelve v2', () => {
    expect(sanearLayout(L([{ id: 'k', tipo: 'kpis', ancho: 12 }]), ctx())).toEqual({ v: 2, items: [{ id: 'k', tipo: 'kpis', ancho: 12, alto: 1, opciones: { ocultos: [] } }] })
    expect(sanearLayout(L2([{ id: 'k', tipo: 'kpis', ancho: 6, alto: 2 }]), ctx()).items[0]).toMatchObject({ ancho: 6, alto: 2 })
  })

  it('regenera ids repetidos', () => {
    const r = sanearLayout(L([{ id: 'x', tipo: 'tendencia', ancho: 6 }, { id: 'x', tipo: 'tendencia', ancho: 6 }]), ctx())
    expect(r.items[0].id).toBe('x')
    expect(r.items[1].id).not.toBe('x')
  })

  it('sanea opciones de bombas y tendencia', () => {
    const r = sanearLayout(
      L([
        { id: 'b', tipo: 'bombas', ancho: 8, opciones: { sitios: ['X'] } },
        { id: 't', tipo: 'tendencia', ancho: 6, opciones: { magnitud: 'caudal', ventanaH: 3 } },
      ]),
      ctx({}, []),
    )
    expect(r.items[0].opciones).toEqual({ sitios: null })
    expect(r.items[1].opciones).toEqual({ magnitud: 'potencia', ventanaH: 1 })
    const ok = sanearLayout(L([{ id: 'b', tipo: 'bombas', ancho: 8, opciones: { sitios: ['B', 'X'] } }]), ctx())
    expect(ok.items[0].opciones).toEqual({ sitios: ['B'] })
  })

  it('conserva misGrafico con gráfico inexistente y defaults sin opciones', () => {
    const r = sanearLayout(L([{ id: 'g', tipo: 'misGrafico', ancho: 6, opciones: { grafico: 'gone' } }, { id: 'k', tipo: 'kpis', ancho: 12 }]), ctx())
    expect(r.items[0].opciones).toEqual({ grafico: 'gone' })
    expect(r.items[1].opciones).toEqual({ ocultos: [] })
  })

  it('no muta la entrada', () => {
    const e = L([{ id: 'x', tipo: 'bombas', ancho: 4, opciones: { sitios: ['X'] } }, { id: 'x', tipo: 'nope', ancho: 1 }])
    const antes = structuredClone(e)
    sanearLayout(e, ctx())
    expect(e).toEqual(antes)
  })
})

describe('layoutEfectivo', () => {
  it('cae a DEFECTO_CODIGO saneado y usa el predeterminado', () => {
    expect(layoutEfectivo(null, null, ctx())).toEqual(sanearLayout(DEFECTO_CODIGO, ctx()))
    const D = { v: 1, items: [{ id: 'd', tipo: 'alarmas', ancho: 12 }] } as unknown as Layout
    expect(layoutEfectivo(null, D, ctx()).items.map((i) => i.id)).toEqual(['d'])
  })
  it('layout malformado cae al siguiente; vacío válido queda vacío', () => {
    const D = { v: 1, items: [{ id: 'd', tipo: 'alarmas', ancho: 12 }] } as unknown as Layout
    const mal = { v: 3, items: [] } as unknown as Layout
    expect(layoutEfectivo(mal, D, ctx())).toEqual(sanearLayout(D, ctx()))
    expect(layoutEfectivo({ v: 1, items: [] } as unknown as Layout, D, ctx()).items).toEqual([])
    expect(layoutEfectivo({ v: 2, items: [] }, D, ctx()).items).toEqual([])
    expect(layoutEfectivo(mal, mal, ctx())).toEqual(sanearLayout(DEFECTO_CODIGO, ctx()))
  })
  it('tendencia caudal se conserva con módulo caudales', () => {
    const r = sanearLayout(L([{ id: 't', tipo: 'tendencia', ancho: 6, opciones: { magnitud: 'caudal', ventanaH: 24 } }]), ctx())
    expect(r.items[0].opciones).toEqual({ magnitud: 'caudal', ventanaH: 24 })
  })
  it('nuevoItem rellena opciones por defecto', () => {
    expect(nuevoItem('tendencia').opciones).toEqual({ magnitud: 'potencia', ventanaH: 1 })
  })
})

describe('mover / moverA / nuevoItem', () => {
  const l: Layout = { v: 2, items: ['a', 'b', 'c'].map((id) => ({ id, tipo: 'tendencia', ancho: 6, alto: 2 })) }
  const ids = (x: Layout) => x.items.map((i) => i.id)
  it('mover en bordes no cambia', () => {
    expect(ids(mover(l, 'a', -1))).toEqual(['a', 'b', 'c'])
    expect(ids(mover(l, 'c', 1))).toEqual(['a', 'b', 'c'])
    expect(ids(mover(l, 'b', 1))).toEqual(['a', 'c', 'b'])
  })
  it('moverA reordena', () => {
    expect(ids(moverA(l, 0, 2))).toEqual(['b', 'c', 'a'])
  })
  it('nuevoItem usa el tamaño por defecto e id único', () => {
    const a = nuevoItem('medidor')
    expect([a.ancho, a.alto]).toEqual([6, 2])
    expect(a.id).toMatch(/^medidor-/)
    expect(nuevoItem('medidor').id).not.toBe(a.id)
  })
})

describe('disponiblesParaAgregar', () => {
  const lay = sanearLayout(L([{ id: 'k', tipo: 'kpis', ancho: 12 }, { id: 't', tipo: 'tendencia', ancho: 6 }]), ctx())
  const d = disponiblesParaAgregar(lay, ctx())
  const de = (tipo: string) => d.find((x) => x.tipo === tipo)
  it('sin licencia no aparece', () => expect(de('generadores')).toBeUndefined())
  it('no múltiple ya presente: deshabilitado; múltiple presente o ausente: habilitado', () => {
    expect(de('kpis')?.deshabilitado).toBe(true)
    expect(de('tendencia')?.deshabilitado).toBe(false)
    expect(de('bombas')?.deshabilitado).toBe(false)
  })
})

describe('disponiblesParaAgregar · misGrafico', () => {
  const vacio = { v: 2 as const, items: [] }
  it('sin gráficos del usuario: deshabilitado; con gráficos: habilitado', () => {
    expect(disponiblesParaAgregar(vacio, ctx({ graficos: [] })).find((x) => x.tipo === 'misGrafico')?.deshabilitado).toBe(true)
    expect(disponiblesParaAgregar(vacio, ctx()).find((x) => x.tipo === 'misGrafico')?.deshabilitado).toBe(false)
  })
})

describe('vecinoPorTecla', () => {
  const ids = ['a', 'b', 'c']
  it('derecha/abajo van al siguiente y izquierda/arriba al anterior', () => {
    expect(vecinoPorTecla(ids, 'b', 'ArrowRight')).toBe('c')
    expect(vecinoPorTecla(ids, 'b', 'ArrowDown')).toBe('c')
    expect(vecinoPorTecla(ids, 'b', 'ArrowLeft')).toBe('a')
    expect(vecinoPorTecla(ids, 'b', 'ArrowUp')).toBe('a')
  })
  it('en los extremos, tecla desconocida o id desconocido devuelve null', () => {
    expect(vecinoPorTecla(ids, 'c', 'ArrowRight')).toBeNull()
    expect(vecinoPorTecla(ids, 'a', 'ArrowUp')).toBeNull()
    expect(vecinoPorTecla(ids, 'b', 'KeyX')).toBeNull()
    expect(vecinoPorTecla(ids, 'z', 'ArrowRight')).toBeNull()
  })
})

describe('paraPredeterminado / sitiosConfig', () => {
  it('quita los Mis gráficos (personales) y deja el resto', () => {
    const l: Layout = { v: 2, items: [nuevoItem('alarmas'), nuevoItem('misGrafico'), nuevoItem('kpis')] }
    expect(paraPredeterminado(l).items.map(x => x.tipo)).toEqual(['alarmas', 'kpis'])
  })
  it('sitios de la config: únicos, sin vacíos', () => {
    expect(sitiosConfig([{ site: ' A ' }, { site: 'A' }, { site: '' }, {}, { site: 'B' }])).toEqual(['A', 'B'])
  })
})

describe('gadget gauges', () => {
  it('es múltiple y sanea su lista', () => {
    const g = (id: string, gauges: unknown) => ({ id, tipo: 'gauges', ancho: 6, opciones: { gauges } })
    const r = sanearLayout(L([g('a', [{ src: 'drive', name: 'B1', field: 'current' }, { src: 'x' }]), g('b', 'nope')]), ctx())
    expect(r.items.map((i) => i.opciones)).toEqual([{ gauges: [{ src: 'drive', name: 'B1', field: 'current' }], estilo: 'arco', tamano: 'M' }, { gauges: [], estilo: 'arco', tamano: 'M' }])
    expect(nuevoItem('gauges').opciones).toEqual({ gauges: [], estilo: 'arco', tamano: 'M' })
  })
})

describe('opciones de personalización', () => {
  const op = (tipo: string, opciones: unknown, c = ctx()) => sanearLayout(L([{ id: 'x', tipo, ancho: 4, opciones }]), c).items[0]?.opciones

  it('título propio en cualquier gadget: recortado a 40, vacío no se guarda', () => {
    expect(op('alarmas', { titulo: '  Mis alarmas ' })).toEqual({ titulo: 'Mis alarmas' })
    expect(op('alarmas', { titulo: '   ' })).toEqual({})
    expect((op('kpis', { titulo: 'x'.repeat(60) })!.titulo as string).length).toBe(40)
    expect(op('kpis', { titulo: 5 })).toEqual({ ocultos: [] })
  })

  it('gauges: estilo arco/línea y tamaño S/M/L con defecto arco M', () => {
    expect(op('gauges', {})).toMatchObject({ estilo: 'arco', tamano: 'M' })
    expect(op('gauges', { estilo: 'linea', tamano: 'L' })).toMatchObject({ estilo: 'linea', tamano: 'L' })
    expect(op('gauges', { estilo: 'x', tamano: 'XL' })).toMatchObject({ estilo: 'arco', tamano: 'M' })
  })

  it('costo: períodos e indicadores válidos en orden; sitios inexistentes fuera', () => {
    expect(op('costo', undefined)).toEqual({ periodos: ['hoy', 'mes'], indicadores: ['costo', 'porLitro'], sitios: null })
    expect(op('costo', { periodos: ['mes_anterior', 'hoy', 'zz'], indicadores: ['franjas', 'kwh'], sitios: ['B', 'X'] }))
      .toEqual({ periodos: ['hoy', 'mes_anterior'], indicadores: ['kwh', 'franjas'], sitios: ['B'] })
    expect(op('costo', { periodos: [], sitios: ['X'] })).toMatchObject({ periodos: ['hoy', 'mes'], sitios: null })
  })

  it('bomba: conserva el nombre aunque no exista; vista y campos', () => {
    expect(op('bomba', undefined)).toEqual({ bomba: '', vista: 'completa', campos: ['estado', 'corriente', 'potencia', 'frecuencia', 'horas', 'energia'] })
    expect(op('bomba', { bomba: 'SAER 9', vista: 'compacta', campos: ['potencia', 'estado'] }))
      .toEqual({ bomba: 'SAER 9', vista: 'compacta', campos: ['estado', 'potencia'] })
  })

  it('caudales: solo con licencia; lista null = todos; unidad L/s por defecto', () => {
    expect(op('caudales', {}, ctx({}, []))).toBeUndefined()
    expect(op('caudales', {})).toEqual({ caudalimetros: null, columnas: ['caudal', 'total', 'estado'], unidad: 'lps' })
    expect(op('caudales', { caudalimetros: ['C1', 3, ''], columnas: ['estado'], unidad: 'm3h' }))
      .toEqual({ caudalimetros: ['C1'], columnas: ['estado'], unidad: 'm3h' })
  })
})

describe('migrarV1', () => {
  it('un layout v1 guardado sale como v2 con los mismos ids, tipos y opciones', () => {
    const v1 = { v: 1 as const, items: [
      { id: 'a', tipo: 'gauges', ancho: 4, opciones: { estilo: 'linea' } },
      { id: 'b', tipo: 'tendencia', ancho: 8 },
      { id: 'c', tipo: 'kpis', ancho: 12 },
      { id: 'd', tipo: 'medidor', ancho: 6, opciones: { titulo: 'Línea' } },
    ] }
    const r = migrarV1(v1)
    expect(r.v).toBe(2)
    expect(r.items).toEqual([
      { id: 'a', tipo: 'gauges', ancho: 3, alto: CATALOGO.gauges.defecto.alto, opciones: { estilo: 'linea' } },
      { id: 'b', tipo: 'tendencia', ancho: 9, alto: CATALOGO.tendencia.defecto.alto },
      { id: 'c', tipo: 'kpis', ancho: 12, alto: 1 },
      { id: 'd', tipo: 'medidor', ancho: 6, alto: 2, opciones: { titulo: 'Línea' } },
    ])
  })
})

describe('encastrar', () => {
  it('redondea al paso de 3 columnas o 1 fila y respeta mínimo y máximo', () => {
    expect(encastrar(7, 'ancho', 3)).toBe(6)
    expect(encastrar(8, 'ancho', 3)).toBe(9)
    expect(encastrar(1, 'ancho', 6)).toBe(6)
    expect(encastrar(40, 'ancho', 3)).toBe(12)
    expect(encastrar(2.6, 'alto', 1)).toBe(3)
    expect(encastrar(0, 'alto', 2)).toBe(2)
    expect(encastrar(9, 'alto', 1)).toBe(4)
  })
})

describe('gadgets nuevos', () => {
  it('sin su módulo no se ofrecen y se descartan al sanear', () => {
    const tipos = ['diagrama', 'comunicaciones', 'demanda', 'regulRecos']
    const sinNada = disponiblesParaAgregar({ v: 2, items: [] }, ctx({}, [])).map((x) => x.tipo as string)
    for (const t of tipos) expect(sinNada).not.toContain(t)
    expect(sanearLayout(L2(tipos.map((tipo) => ({ id: tipo, tipo, ancho: 6, alto: 2 }))), ctx({}, [])).items).toEqual([])
    const todo = ctx({}, ['unifilar', 'comunicaciones', 'medidores'])
    expect(sanearLayout(L2(tipos.map((tipo) => ({ id: tipo, tipo, ancho: 6, alto: 2 }))), todo).items.map((i) => i.tipo)).toEqual(tipos)
  })
  it('la línea de bombeo es de 6 × 3', () => {
    expect(CATALOGO.bombas.defecto).toEqual({ ancho: 6, alto: 3 })
  })
})

describe('versionChica', () => {
  const v = (tipo: ItemGadget['tipo'], ancho: ItemGadget['ancho'], alto: ItemGadget['alto']) => versionChica({ tipo, ancho, alto })
  it('3 × 1 es chico y 3 × 2 suma detalle; más grande, completo', () => {
    expect([v('bombas', 3, 1), v('bombas', 3, 2), v('bombas', 3, 3), v('bombas', 6, 1)]).toEqual([1, 2, 0, 0])
  })
  it('costo, demanda y tendencia guardados en 3 × 2 siguen completos; los que no tienen versión chica, también', () => {
    expect([v('costo', 3, 1), v('costo', 3, 2), v('demanda', 3, 2), v('tendencia', 3, 2), v('gauges', 3, 1), v('kpis', 3, 1)]).toEqual([1, 0, 0, 0, 0, 0])
  })
  it('un layout guardado con los mínimos de antes conserva sus tamaños', () => {
    const items = [['bombas', 6, 2], ['medidor', 3, 2], ['generadores', 6, 2], ['comunicaciones', 6, 1], ['costo', 3, 2]].map(([tipo, ancho, alto]) => ({ id: String(tipo), tipo, ancho, alto }))
    const r = sanearLayout(L2(items), ctx({}, ['medidores', 'generadores', 'comunicaciones']))
    expect(r.items.map((i) => [i.tipo, i.ancho, i.alto])).toEqual(items.map((i) => [i.tipo, i.ancho, i.alto]))
  })
})

describe('grillaDashboard', () => {
  it('`dense` solo fuera de edición: al personalizar, lo que se ve sigue el orden de la lista (▲▼ y teclado)', () => {
    expect(grillaDashboard(false)).toContain('md:grid-flow-row-dense')
    expect(grillaDashboard(true)).not.toContain('dense')
    expect(grillaDashboard(true)).toContain('md:auto-rows-[120px]')
  })
})
