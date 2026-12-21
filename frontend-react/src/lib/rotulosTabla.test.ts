import { describe, expect, it } from 'vitest'
import { rotulosDeFila } from './rotulosTabla'

describe('rotulosDeFila', () => {
  it('cada celda lleva el encabezado de su columna; la de acciones, ninguno', () => {
    expect(rotulosDeFila(['Nombre', 'IP', ''], [1, 1, 1])).toEqual(['Nombre', 'IP', null])
  })
  it('una celda que abarca varias columnas no lleva rótulo y corre las siguientes', () => {
    expect(rotulosDeFila(['Nombre', 'Modo', 'Tap', 'Estado'], [1, 2, 1])).toEqual(['Nombre', null, 'Estado'])
  })
})
