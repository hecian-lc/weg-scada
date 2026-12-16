import { describe, expect, it } from 'vitest'
import { contadoresPlanta } from './contadores'
import { textoContador } from '../marca/hecian-estados.js'

const stats = { faults: 2, offline: 1, alarms: 6 }

describe('contadoresPlanta', () => {
  it('el orden es siempre alta, sin comunicación y baja', () => {
    expect(contadoresPlanta(stats, 0, true).map(c => c.prio)).toEqual(['alta', 'invalido', 'baja'])
    expect(contadoresPlanta({ faults: 0, offline: 0, alarms: 0 }, 0, false).map(c => c.prio)).toEqual(['alta', 'invalido', 'baja'])
  })

  it('sin dato (antes de la primera lectura o con la conexión caída) no muestra 0 como si estuviera todo bien', () => {
    for (const c of contadoresPlanta({ faults: 0, offline: 0, alarms: 0 }, 0, false)) expect(c.n).toBeNull()
    for (const c of contadoresPlanta(stats, 3, false)) expect(c.n).toBeNull()
  })

  it('sin comunicación suma equipos y medidores caídos', () => {
    const [alta, inv, baja] = contadoresPlanta(stats, 3, true)
    expect([alta.n, inv.n, baja.n]).toEqual([2, 4, 6])
  })

  it('cada contador dice qué cuenta, para el lector de pantalla', () => {
    expect(contadoresPlanta(stats, 0, true).map(c => c.que)).toEqual(['equipos en falla', 'equipos sin comunicación', 'alarmas por umbral'])
  })

  it('más de 99 se muestra 99+ (texto de la marca)', () => {
    expect(contadoresPlanta({ faults: 120, offline: 0, alarms: 0 }, 0, true)[0].n).toBe(120)
    expect(textoContador(120)).toBe('99+')
  })
})
