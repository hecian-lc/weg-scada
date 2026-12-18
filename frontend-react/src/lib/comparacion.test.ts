import { describe, expect, test } from 'vitest'
import { diaSemana, notaComparacion, pctPerdida, rangoAnterior } from './comparacion'

describe('notaComparacion', () => {
  test('porcentaje redondeado con signo y el día de la semana', () => {
    expect(notaComparacion(7402, 7710, '2026-11-26')).toBe('−4 % que el jueves')
    expect(notaComparacion(41880, 41060, '2026-11-26')).toBe('+2 % que el jueves')
  })
  test('día en curso: aclara que es a la misma hora', () => {
    expect(notaComparacion(110, 100, '2026-11-26', true)).toBe('+10 % que el jueves a esta hora')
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

describe('pctPerdida', () => {
  const meters = [{ name: 'PM8000', energyKwh: 8571 }, { name: 'S1', energyKwh: 4000 }, { name: 'S2', energyKwh: 3402 }]
  test('sobre la energía del medidor de entrada, no la suma de todos', () => {
    expect(pctPerdida({ main: 'PM8000', energyKwh: 1169 }, meters)).toBeCloseTo(13.64, 2)
  })
  test('sin pérdida, sin entrada o entrada en cero: null', () => {
    expect(pctPerdida(null, meters)).toBeNull()
    expect(pctPerdida({ main: 'PM8000', energyKwh: null }, meters)).toBeNull()
    expect(pctPerdida({ main: 'X', energyKwh: 10 }, meters)).toBeNull()
    expect(pctPerdida({ main: 'S1', energyKwh: 10 }, [{ name: 'S1', energyKwh: 0 }])).toBeNull()
  })
})

describe('rangoAnterior', () => {
  const hora = (h: number, m = 0) => new Date(2026, 10, 28, h, m).getTime()
  test('día en curso: el anterior desde las 00:00 hasta la misma hora', () => {
    const r = rangoAnterior('2026-11-28', hora(10, 30))
    expect(r.parcial).toBe(true)
    expect(new Date(r.from).getTime()).toBe(new Date(2026, 10, 27, 0, 0).getTime())
    expect(new Date(r.to).getTime()).toBe(new Date(2026, 10, 27, 10, 30).getTime())
  })
  test('día pasado: el anterior completo', () => {
    const r = rangoAnterior('2026-11-20', hora(10, 30))
    expect(r.parcial).toBe(false)
    expect(new Date(r.from).getTime()).toBe(new Date(2026, 10, 19).getTime())
    expect(new Date(r.to).getTime()).toBe(new Date(2026, 10, 20).getTime())
  })
  test('cruce de mes', () => {
    expect(new Date(rangoAnterior('2026-12-01', hora(10)).from).getTime()).toBe(new Date(2026, 10, 30).getTime())
  })
})
