import { describe, expect, it, vi } from 'vitest'
import { variablesMedidor } from './medidor'
import type { CampoState, Drive, Meter } from '../types'

// El store de las bombas lee window al cargarse
vi.stubGlobal('window', { location: { protocol: 'http:', host: 'localhost' } })
vi.stubGlobal('localStorage', { getItem: () => null })
const { notaMedidor, resumenBombas, resumenGeneradores, resumenSerie } = await import('./chico')

const T = 1_000_000
const d = (o: Partial<Drive> = {}) => ({ name: 'B', type: 'CFW900', online: true, running: true, power: 100, _ts: T, ...o }) as Drive

describe('resumenBombas', () => {
  it('todo normal: cuenta en marcha y la nota es la potencia', () => {
    expect(resumenBombas([d(), d({ running: false, power: 0 })], T)).toEqual({ marcha: 1, total: 2, nota: { texto: '100 kW' } })
  })
  it('nombra lo anormal por gravedad, con el símbolo del más grave; fuera de servicio no cuenta', () => {
    const r = resumenBombas([d(), d({ hasFault: true, running: false }), d({ online: false }), d({ _ts: T - 60_000 }), d({ online: false, fueraServicio: true })], T)
    expect(r.total).toBe(4)
    expect(r.nota).toEqual({ texto: '1 en falla · 2 sin comunicación', prioridad: 'alta' })
  })
  it('fuera de licencia no es una falla de comunicación', () => {
    expect(resumenBombas([d(), d({ online: false, license: 'excedido' })], T).nota).toEqual({ texto: '100 kW' })
  })
})

it('resumenGeneradores: en marcha, potencia entregada y sin comunicación', () => {
  const g = (valores: CampoState['valores'], o: Partial<CampoState> = {}) => ({ online: true, valores, ...o }) as CampoState
  expect(resumenGeneradores([g({ rpm: 1500, kw: 380 }), g({ rpm: 0, kw: 0 })])).toEqual({ marcha: 1, total: 2, nota: { texto: '380 kW entregando' } })
  // con una advertencia sigue en marcha
  expect(resumenGeneradores([g({ rpm: 1500, kw: 380 }, { alarmas: { x: 1 }, niveles: { x: 2 } } as unknown as Partial<CampoState>)])).toEqual({ marcha: 1, total: 1, nota: { texto: '1 con advertencia', prioridad: 'baja' } })
  expect(resumenGeneradores([g({ rpm: 1500, kw: 380 }), undefined]).nota).toEqual({ texto: '1 sin comunicación', prioridad: 'invalido' })
})

describe('notaMedidor', () => {
  const m = (o: Partial<Meter> = {}) => ({ name: 'M', online: true, voltage: 33000, current: 50, power: 900000, pf: 0.97, ...o }) as Meter
  const nota = (x: Meter, vivo = true, desde: string | null = null) => notaMedidor(x, vivo, variablesMedidor(x, vivo, false), 1310, desde)
  it('normal: máxima del día', () => expect(nota(m())).toEqual({ texto: 'Máx. hoy 1.310 kW' }))
  it('fuera de rango: la más grave, con su lado', () => {
    expect(nota(m({ current: 150, voltage: 23750 }))).toEqual({ texto: 'Tensión L-L baja: 23,75 kV', prioridad: 'alta' })
    expect(nota(m({ pf: 0.8 }))).toEqual({ texto: 'Factor de potencia bajo: 0,80', prioridad: 'baja' })
  })
  it('sin comunicación: desde cuándo solo si se sabe', () => {
    expect(nota(m({ online: false }), false, '09:14')).toEqual({ texto: 'Sin comunicación desde 09:14', prioridad: 'invalido' })
    expect(nota(m({ online: false }), false)?.texto).toBe('Sin comunicación')
  })
})

it('resumenSerie: máxima con su hora (la primera si se repite), media y mínima; sin puntos, null', () => {
  expect(resumenSerie([{ ts: 1, v: 10 }, { ts: 2, v: 40 }, { ts: 3, v: 40 }, { ts: 4, v: -2 }])).toEqual({ max: { ts: 2, v: 40 }, min: -2, media: 22 })
  expect(resumenSerie([])).toBeNull()
})
