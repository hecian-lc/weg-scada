import { describe, expect, it } from 'vitest'
import { variante, ordenarActivas, conteoActivas, reconocimiento, tipoLabel, type Alarm } from './alarmas'

const a = (x: Partial<Alarm>): Alarm => ({ device: 'SAER 1', type: 'FALLA', text: '', start: 0, end: null, ack: null, pendiente: true, ...x })

describe('tipoLabel', () => {
  it('potencia alta se lee en español, no como código', () => {
    expect(tipoLabel('POTENCIA_ALTA')).toBe('Potencia alta')
  })
})

describe('variante', () => {
  it('relleno si está activa y pendiente, punteado si se normalizó sin reconocer y contorno si está reconocida', () => {
    expect(variante(a({}))).toBe('sin-reconocer')
    expect(variante(a({ end: 5 }))).toBe('normalizada')
    expect(variante(a({ pendiente: false, ack: { user: 'demo', ts: 1 } }))).toBe('reconocida')
  })
})

describe('reconocimiento', () => {
  it('dice quién y cuándo, o qué falta', () => {
    const hora = () => '10:53'
    expect(reconocimiento(a({ pendiente: false, ack: { user: 'demo', ts: 1 } }), hora)).toBe('Reconocida por demo, 10:53')
    expect(reconocimiento(a({}), hora)).toBe('Sin reconocer')
    expect(reconocimiento(a({ end: 5 }), hora)).toBe('Normalizada sin reconocer')
    expect(reconocimiento(a({ type: 'SIN_COMUNICACION', pendiente: false }), hora)).toBe('—')
  })
})

describe('ordenarActivas', () => {
  it('alta, después media y sin comunicación, después baja; dentro de cada una, la más nueva primero', () => {
    const r = ordenarActivas([
      a({ type: 'TEMP_ALTA', start: 9 }), a({ type: 'SIN_COMUNICACION', start: 1 }), a({ type: 'FALLA', start: 2 }),
      a({ type: 'FALLA', start: 5 }), a({ type: 'BLOQUEO', start: 3 }),
    ])
    expect(r.map(x => `${x.type}@${x.start}`)).toEqual(['FALLA@5', 'FALLA@2', 'BLOQUEO@3', 'SIN_COMUNICACION@1', 'TEMP_ALTA@9'])
  })
  it('no cambia la lista recibida', () => {
    const l = [a({ start: 1 }), a({ start: 2 })]
    ordenarActivas(l)
    expect(l.map(x => x.start)).toEqual([1, 2])
  })
})

describe('conteoActivas', () => {
  it('cuenta por prioridad solo las vigentes (las normalizadas sin reconocer no suman)', () => {
    expect(conteoActivas([
      a({}), a({ type: 'DISPARO' }), a({ type: 'FALLA', end: 3 }), a({ type: 'SIN_COMUNICACION', pendiente: false }),
      a({ type: 'BLOQUEO' }), a({ type: 'TEMP_ALTA' }), a({ type: 'CORRIENTE_ALTA' }),
    ])).toEqual({ alta: 2, media: 1, invalido: 1, baja: 2 })
  })
})
