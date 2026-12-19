import { expect, it } from 'vitest'
import { buscarCompatibles, COMPATIBLES } from './compatibles'
import { seccionesAjustes } from './ajustes'

it('busca por marca, modelo o tipo, sin acentos, y sin texto da todo', () => {
  expect(buscarCompatibles('  ')).toEqual(COMPATIBLES)
  expect(buscarCompatibles('weg ssw').flatMap(g => g.modelos.map(m => m.nombre))).toEqual(['WEG SSW900'])
  expect(buscarCompatibles('caudalimetro')).toHaveLength(1)
  expect(buscarCompatibles('cfw11')).toEqual([])
})
it('no ofrece «Otro» como modelo y cada grupo apunta a una sección que existe', () => {
  expect(COMPATIBLES.flatMap(g => g.modelos).some(m => m.nombre === 'Otro')).toBe(false)
  const keys = seccionesAjustes('superadmin', () => true).map(s => s.key)
  for (const g of COMPATIBLES) expect(keys).toContain(g.seccion)
})
