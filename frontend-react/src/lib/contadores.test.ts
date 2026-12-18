import { describe, expect, it } from 'vitest'
import { contadoresPlanta } from './contadores'
import { textoContador } from '../marca/hecian-estados.js'

const c = { alta: 2, media: 0, invalido: 4, baja: 6 }

describe('contadoresPlanta', () => {
  it('el orden es siempre alta, sin comunicación y baja', () => {
    expect(contadoresPlanta(c).map(x => x.prio)).toEqual(['alta', 'invalido', 'baja'])
    expect(contadoresPlanta(null).map(x => x.prio)).toEqual(['alta', 'invalido', 'baja'])
  })

  it('media aparece entre alta y sin comunicación solo si hay alguna', () => {
    expect(contadoresPlanta({ ...c, media: 1 }).map(x => x.prio)).toEqual(['alta', 'media', 'invalido', 'baja'])
  })

  it('sin dato no muestra 0 como si estuviera todo bien', () => {
    for (const x of contadoresPlanta(null)) expect(x.n).toBeNull()
  })

  it('las cantidades salen del conteo', () => {
    expect(contadoresPlanta(c).map(x => x.n)).toEqual([2, 4, 6])
  })

  it('cada contador dice qué cuenta, para el lector de pantalla', () => {
    expect(contadoresPlanta({ ...c, media: 1 }).map(x => x.que)).toEqual(['alarmas altas', 'alarmas medias', 'equipos sin comunicación', 'alarmas bajas'])
  })

  it('más de 99 se muestra 99+ (texto de la marca)', () => {
    expect(textoContador(120)).toBe('99+')
  })
})
