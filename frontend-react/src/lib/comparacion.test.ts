import { describe, expect, test } from 'vitest'
import { diaSemana, notaComparacion } from './comparacion'

describe('notaComparacion', () => {
  test('porcentaje redondeado con signo y el día de la semana', () => {
    expect(notaComparacion(7402, 7710, '2026-11-26')).toBe('−4 % que el jueves')
    expect(notaComparacion(41880, 41060, '2026-11-26')).toBe('+2 % que el jueves')
  })
  test('sin cambio', () => {
    expect(notaComparacion(100, 100.2, '2026-11-26')).toBe('igual que el jueves')
  })
  test('sin dato de alguno de los dos días, o el anterior en cero: nada', () => {
    expect(notaComparacion(null, 10, '2026-11-26')).toBe('')
    expect(notaComparacion(10, undefined, '2026-11-26')).toBe('')
    expect(notaComparacion(10, 0, '2026-11-26')).toBe('')
  })
  test('diaSemana no se corre por el huso horario', () => {
    expect(diaSemana('2026-11-29')).toBe('domingo')
    expect(diaSemana('2026-11-30')).toBe('lunes')
  })
})
