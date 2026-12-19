import { describe, expect, it } from 'vitest'
import { condicionVigente, estadoEquipo, estadoDrive, TEXTO_MARCHA } from './estadoEquipo'

const base = { online: true, falla: null, alarma: null, desde: null }

describe('estadoEquipo', () => {
  it('en marcha y cerrado van con relleno verde; parado, listo y abierto en contorno', () => {
    expect(estadoEquipo({ ...base, marcha: 'en-marcha' }).relleno).toBe(true)
    expect(estadoEquipo({ ...base, marcha: 'cerrado' }).relleno).toBe(true)
    for (const m of ['parado', 'listo', 'abierto'] as const) expect(estadoEquipo({ ...base, marcha: m }).relleno).toBe(false)
  })

  it('manual es neutro: contorno y nunca condición por sí solo', () => {
    expect(estadoEquipo({ ...base, marcha: 'manual' })).toEqual({ pieza: 'manual', relleno: false, condicion: null })
  })

  it('lo normal no lleva condición', () => {
    expect(estadoEquipo({ ...base, marcha: 'en-marcha' }).condicion).toBeNull()
  })

  it('la falla es alta y la alarma baja, con su texto', () => {
    expect(estadoEquipo({ ...base, marcha: 'parado', falla: 'F070 sobrecorriente', alarma: 'Temperatura alta' }).condicion)
      .toEqual({ prio: 'alta', texto: 'F070 sobrecorriente', desde: null })
    expect(estadoEquipo({ ...base, marcha: 'en-marcha', alarma: 'Temperatura alta' }).condicion)
      .toEqual({ prio: 'baja', texto: 'Temperatura alta', desde: null })
  })

  it('sin comunicación: «?» con desde, conserva el último estado pero nunca en verde', () => {
    const e = estadoEquipo({ online: false, marcha: 'en-marcha', falla: 'vieja', alarma: null, desde: 1000 })
    expect(e.pieza).toBe('en-marcha')
    expect(e.relleno).toBe(false)
    expect(e.condicion).toEqual({ prio: 'invalido', texto: 'Sin comunicación', desde: 1000 })
  })

  it('los textos van en oración normal', () => {
    expect(TEXTO_MARCHA['en-marcha']).toBe('En marcha')
    expect(TEXTO_MARCHA.parado).toBe('Parado')
  })
})

describe('estadoDrive', () => {
  const d = { online: true, running: false, ready: false, hasFault: false, faultText: '' }
  it('marcha, listo o parado según el variador', () => {
    expect(estadoDrive({ ...d, running: true }, false).marcha).toBe('en-marcha')
    expect(estadoDrive({ ...d, ready: true }, false).marcha).toBe('listo')
    expect(estadoDrive(d, false).marcha).toBe('parado')
  })
  it('el dato viejo cuenta como sin comunicación', () => {
    expect(estadoDrive({ ...d, running: true }, true).online).toBe(false)
  })
  it('la falla lleva el texto del variador', () => {
    expect(estadoDrive({ ...d, hasFault: true, faultText: 'F070' }, false).falla).toBe('F070')
  })
})

const a = (type: string, start: number) => ({ device: 'M', type, text: '', start, end: null })
const vigentes = [a('FALLA', 1), a('SIN_COMUNICACION', 2), a('TEMP_ALTA', 3)]

it('la hora sale de la alarma que corresponde a la condición que se muestra', () => {
  expect(condicionVigente({ online: true, hasFault: true }, false, null, vigentes)).toMatchObject({ alarma: null, desde: 1 })
  expect(condicionVigente({ online: false, hasFault: false }, false, null, vigentes)).toMatchObject({ alarma: null, desde: 2 })
  expect(condicionVigente({ online: true, hasFault: false }, false, 'Torque alto', vigentes)).toMatchObject({ alarma: 'Torque alto', desde: 3 })
  expect(condicionVigente({ online: true, hasFault: false }, false, null, vigentes)).toEqual({ alarma: 'Temperatura alta', media: false, desde: 3 })
  expect(condicionVigente({ online: true, hasFault: false }, false, null, [])).toEqual({ alarma: null, media: false, desde: null })
  const vig = condicionVigente({ online: true, hasFault: false }, false, null, [a('ERRORES_COMM', 4)])
  expect(estadoEquipo({ online: true, marcha: 'en-marcha', ...vig }).condicion).toEqual({ prio: 'media', texto: 'Errores de comunicación', desde: 4 })
})
