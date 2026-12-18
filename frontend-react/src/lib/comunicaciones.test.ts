import { describe, it, expect } from 'vitest'
import { create } from 'zustand'
import { conteoEnlaces, enlacesVisibles, selComms } from './comunicaciones'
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
