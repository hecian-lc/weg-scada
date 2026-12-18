import { describe, it, expect } from 'vitest'
import { conexionCampo } from './conexionCampo'
import type { CampoState } from '../types'

const st = (o: Partial<CampoState>) => ({ name: 'R1', kind: 'reco', modelo: 'x', online: true, valores: {}, alarmas: {}, ...o }) as CampoState

describe('conexionCampo', () => {
  it('distingue esperando, fuera de licencia, fuera de servicio, sin enlace y sin comunicación', () => {
    expect(conexionCampo(undefined)).toBe('esperando')
    expect(conexionCampo(st({ online: true, license: 'excedido' }))).toBe('licencia')
    expect(conexionCampo(st({ online: false, fueraServicio: true }))).toBe('fuera-servicio')
    expect(conexionCampo(st({ online: false, sinEnlace: 'PtP Norte' }))).toBe('sin-enlace')
    expect(conexionCampo(st({ online: false }))).toBe('sin-comunicacion')
    expect(conexionCampo(st({ online: true }))).toBe('en-linea')
  })
})
