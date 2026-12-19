import { describe, it, expect } from 'vitest'
import { create } from 'zustand'
import { conteoCom, conteoEnlaces, enlacesVisibles, gruposCom, selComms, type EstadosVivos } from './comunicaciones'
import type { AppConfig, CommConfig, CommState } from '../types'

const c = (name: string, ip: string, extra: Partial<CommConfig> = {}) => ({ name, ip, tipo: 'airmax', ...extra }) as CommConfig
const s = (name: string, online: boolean, remotoIp?: string) => ({ name, online, remotoIp }) as CommState

describe('enlacesVisibles', () => {
  it('saca los desactivados y muestra una sola vez un radioenlace con los dos extremos cargados', () => {
    const lista = [c('PtP Norte A', '10.0.0.1'), c('PtP Norte B', '10.0.0.2'), c('RUT Sur', '10.0.0.9', { tipo: 'rut' }), c('Viejo', '10.0.0.5', { enabled: false })]
    const vivos = new Map([['PtP Norte A', s('PtP Norte A', true, '10.0.0.2')], ['PtP Norte B', s('PtP Norte B', true, '10.0.0.1')]])
    const r = enlacesVisibles(lista, vivos)
    expect(r.visibles.map((x) => x.name)).toEqual(['PtP Norte A', 'RUT Sur'])
    expect(r.unido.get('PtP Norte B')).toBe('PtP Norte A')
  })
  it('sin lectura del extremo no se pueden unir: se ven los dos', () => {
    expect(enlacesVisibles([c('A', '1'), c('B', '2')], new Map()).visibles).toHaveLength(2)
  })
})

describe('selComms con la configuración cargando por la red', () => {
  // zustand 5 entra en bucle si el selector devuelve un valor nuevo en cada lectura del mismo estado
  it('devuelve el mismo valor en lecturas repetidas, antes y después de que llega la configuración', async () => {
    const store = create<{ config: AppConfig | null }>(() => ({ config: null }))
    expect(selComms(store.getState())).toBe(selComms(store.getState()))
    await new Promise((r) => setTimeout(r, 5))
    store.setState({ config: { comms: [c('A', '1')] } as unknown as AppConfig })
    expect(selComms(store.getState())).toBe(selComms(store.getState()))
    expect(selComms(store.getState())).toHaveLength(1)
  })
})

describe('conteoEnlaces', () => {
  it('un enlace que todavía no reportó no cuenta como en línea ni como caído', () => {
    const vivos = new Map([['A', s('A', true)], ['B', s('B', false)]])
    expect(conteoEnlaces([c('A', '1'), c('B', '2'), c('C', '3')], vivos)).toEqual({ total: 3, enLinea: 1, caidos: 1 })
    expect(conteoEnlaces([c('A', '1'), c('B', '2')], new Map())).toEqual({ total: 2, enLinea: 0, caidos: 0 })
  })
})

describe('gruposCom', () => {
  const now = 1_000_000_000
  const cfg = {
    gateways: [{ name: 'GW-1', ip: '10.0.0.1', kind: 'plc' }, { name: 'GW-2', ip: '10.0.0.2', kind: 'adam' }, { name: 'GW-3', ip: '10.0.0.3' }],
    devices: [
      { name: 'B1', type: 'CFW900', ip: '1.1.1.1', unitId: 3 }, { name: 'B2', type: 'SSW900', ip: '', gateway: 'GW-1', slot: 0, unitId: 1 },
      { name: 'B3', type: 'SSW900', ip: '', gateway: 'GW-2', unitId: 7 }, { name: 'B4', type: 'CFW900', ip: '1', unitId: 1, fueraServicio: true }, { name: 'B5', type: 'CFW900', ip: '1', unitId: 1, enabled: false },
    ],
    meters: [{ name: 'M1', type: 'PM8000', ip: '2.2.2.2', unitId: 1 }],
    reguladores: [{ name: 'R1', modelo: 'tsea-dnp3', ip: '3.3.3.3', protocolo: 'dnp3', dnp3: { outstation: 10, maestro: 3 } }],
  } as unknown as AppConfig
  const vivos: EstadosVivos = {
    drives: new Map([
      ['B1', { online: true, _ts: now - 3_600_000, commErrors: 0 }], ['B2', { online: true, _ts: now - 2000, commErrors: 0 }],
      ['B3', { online: false, _ts: now, commErrors: 12, sinEnlace: 'RUT' }], ['B4', { online: false, _ts: now }],
    ]), meters: new Map(), flowmeters: new Map(), campo: new Map([['R1', { online: true, _ts: now, ts: 1 }]]),
  }
  const g = gruposCom(cfg, vivos, [{ device: 'B3', type: 'SIN_COMUNICACION', text: '', start: 5, end: null }], now)
  const f = Object.fromEntries(g.flatMap(x => x.filas).map(x => [x.name, x]))

  it('estado, vía y último dato de cada equipo', () => {
    expect(f.B1).toMatchObject({ estado: 'sin-com', via: '1.1.1.1 · id 3', ultimo: null, desde: now - 3_600_000 }) // dato viejo
    expect(f.B2).toMatchObject({ estado: 'en-linea', via: 'GW-1 · slot 0', ultimo: now - 2000, desde: null })
    expect(f.B3).toMatchObject({ estado: 'sin-com', via: 'GW-2 · id 7', ultimo: null, desde: 5, errores: 12, nota: 'RUT' })
    expect(f.M1).toMatchObject({ estado: 'esperando', errores: null })
    expect(f.R1).toMatchObject({ estado: 'en-linea', modelo: 'TSEA (DNP3)', via: '3.3.3.3 · DNP3 10', ultimo: now })
    expect(f.B5).toBeUndefined()
  })
  it('un caudalímetro por la IP del gateway lo deja en línea, y sin pollMs aguanta una vuelta lenta', () => {
    const c2 = { ...cfg, flowmeters: [{ name: 'F1', ip: '10.0.0.2', unitId: 2 }] } as unknown as AppConfig
    const en = (hace: number) => Object.fromEntries(gruposCom(c2, { ...vivos, flowmeters: new Map([['F1', { online: true, ts: now - hace }]]) }, [], now).flatMap(x => x.filas).map(x => [x.name, x.estado]))
    expect(en(20_000)).toMatchObject({ F1: 'en-linea', 'GW-2': 'en-linea', B3: 'sin-com' })
    expect(en(31_000)).toMatchObject({ F1: 'sin-com', 'GW-2': 'sin-com' })
  })
  it('el gateway sale de sus equipos y los fuera de servicio no cuentan', () => {
    expect([f['GW-1'].estado, f['GW-2'].estado, f['GW-3'].estado]).toEqual(['en-linea', 'sin-com', 'esperando'])
    expect(conteoCom(g.find(x => x.titulo === 'Variadores')!.filas)).toEqual({ total: 1, enLinea: 0 })
  })
})
