import { describe, it, expect, vi } from 'vitest'

// El store lee window/localStorage al cargarse: entorno mínimo antes de importarlo
const mem = new Map<string, string>()
vi.stubGlobal('window', { location: { protocol: 'http:', host: 'localhost' } })
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => mem.set(k, v), removeItem: (k: string) => mem.delete(k) })
const { useDrivesStore, computeStats, spAlarmReasons } = await import('./drives')
const { estado } = await import('../components/MotorStrip')

describe('mensajes en vivo en lote', () => {
  it('los datos de todos los equipos de una vuelta llegan al store en pocas actualizaciones', () => {
    vi.useFakeTimers()
    let cambios = 0
    const quitar = useDrivesStore.subscribe((s, p) => { if (s.drives !== p.drives) cambios++ })
    useDrivesStore.getState().connect(2000)
    vi.advanceTimersByTime(2500)
    const equipos = useDrivesStore.getState().drives.size
    useDrivesStore.getState().disconnect()
    quitar(); vi.useRealTimers()
    expect(equipos).toBeGreaterThan(3)
    expect(cambios).toBeLessThanOrEqual(3)
  })
})

describe('alarmas por umbral', () => {
  it('potencia alta muestra el valor y el límite', () => {
    const d = { name: 'SAER 1', type: 'CFW900', online: true, power: 391.24, alarmPowerHigh: true, spPowerHigh: 390 } as never
    expect(spAlarmReasons(d)).toEqual(['Potencia alta 391.2kW (>390)'])
  })
})

describe('motor fuera de licencia', () => {
  const d = (x: object) => ({ name: 'SAER 1', online: false, running: false, hasFault: false, ...x }) as never

  it('dice FUERA DE LICENCIA y no SIN COMUNICACIÓN', () => {
    expect(estado(d({ license: 'excedido' }), false).txt).toBe('FUERA DE LICENCIA')
    expect(estado(d({}), false).txt).toBe('SIN COMUNICACIÓN')
  })

  it('no cuenta como caído', () => {
    const s = computeStats(new Map([['a', d({ license: 'excedido' })], ['b', d({})], ['c', d({ online: true })]]))
    expect([s.total, s.online, s.offline]).toEqual([2, 1, 1])
  })
})
