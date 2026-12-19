import { describe, expect, it } from 'vitest'
import { desbalance, reservadas, variablesMedidor } from './medidor'
import type { Meter } from '../types'
import type { ArchivoTarifas, Potencia } from '@/views/config/tarifas'

const m = (o: Partial<Meter>) => ({ name: 'M', type: 'PM8000', ip: '', online: true, voltage: 31500, current: 50, power: 900000, pf: 0.97, ...o }) as Meter
const de = (o: Partial<Meter>, vivo = true, plano?: (k: string) => boolean) => Object.fromEntries(variablesMedidor(m(o), vivo, false, {}, plano).map(v => [v.k, v]))

describe('variablesMedidor', () => {
  it('marca el lado y la gravedad de lo que sale del rango', () => {
    expect(de({}).voltage.fuera).toBeUndefined()
    expect(de({ voltage: 23750 }).voltage.fuera).toEqual({ lado: 'bajo', prio: 'alta' })
    expect(de({ current: 150 }).current.fuera).toEqual({ lado: 'sobre', prio: 'baja' })
    expect(de({ pf: -0.8 }).pf.fuera).toEqual({ lado: 'bajo', prio: 'baja' })
  })
  it('sin comunicación no da valores ni marcas', () => {
    expect(variablesMedidor(m({ voltage: 0, reactive: 9 }), false, true).every(v => v.valor === null && !v.fuera)).toBe(true)
  })
  it('reactiva 0 sin registro y frecuencia 0 son «sin dato», y una barra sin colores no marca', () => {
    expect(variablesMedidor(m({ reactive: 0 }), true, true)[3].valor).toBe('0')
    expect(de({ reactive: 0, frequency: 0 })).toMatchObject({ reactive: { valor: null }, frequency: { valor: null } })
    expect(de({ voltage: 23750 }, true, () => true).voltage).toMatchObject({ nota: '' })
    expect(de({ voltage: 23750 }, true, () => true).voltage.fuera).toBeUndefined()
  })
})

it('desbalance: mayor apartamiento sobre la media', () => {
  expect(desbalance([100, 100, 130])).toBeCloseTo(18.18, 2)
  expect(desbalance([100, null, 100])).toBeNull()
  expect(desbalance([0, 0, 0])).toBeNull()
})

describe('reservadas', () => {
  const cargo = (reservadaKw: number) => ({ reservadaKw, precioKw: 0, precioExcesoKw: 0 })
  const arch = (potencia: Potencia): ArchivoTarifas => ({
    moneda: 'Gs', asignacion: { A: { tarifa: 't-aaaa', medidor: 'M' } },
    tarifas: [{ id: 't-aaaa', nombre: 'MT', versiones: [{ desde: '2026-01-01', franjas: [], resto: { nombre: 'Resto', precioKwh: 1 }, potencia }] }],
  })
  it('única, diferencial, sin asignar y sin versión vigente', () => {
    expect(reservadas(arch({ modo: 'unica', ...cargo(1500) }), 'M', '2026-12-19')).toEqual([{ texto: 'reservada', kw: 1500 }])
    expect(reservadas(arch({ modo: 'diferencial', punta: cargo(800), fuera: cargo(1500) }), 'M', '2026-12-19').map(r => r.kw)).toEqual([800, 1500])
    expect(reservadas(arch({ modo: 'unica', ...cargo(1500) }), 'Otro', '2026-12-19')).toEqual([])
    expect(reservadas(arch({ modo: 'unica', ...cargo(1500) }), 'M', '2025-12-31')).toEqual([])
  })
})
