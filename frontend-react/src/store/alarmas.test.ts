import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiJson = vi.fn()
vi.mock('@/lib/api', () => ({ apiJson: (...a: unknown[]) => apiJson(...a) }))
vi.stubEnv('VITE_DATA_MODE', 'live')
const { useAlarmasStore } = await import('./alarmas')

const alarma = (device: string) => ({ device, type: 'FALLA', text: '', start: 1, end: null, pendiente: true })
const diferido = () => { let ok!: (v: unknown) => void; const p = new Promise(r => { ok = r }); return { p, ok } }

describe('store de alarmas activas', () => {
  beforeEach(() => { apiJson.mockReset(); useAlarmasStore.setState({ activas: null, error: null }) })

  it('si falla, conserva la última lista y guarda el error', async () => {
    apiJson.mockResolvedValueOnce({ alarms: [alarma('SAER 1')] })
    await useAlarmasStore.getState().cargar()
    apiJson.mockRejectedValueOnce(new Error('502'))
    await useAlarmasStore.getState().cargar()
    expect(useAlarmasStore.getState().activas?.map(a => a.device)).toEqual(['SAER 1'])
    expect(useAlarmasStore.getState().error).toBe('502')
  })

  it('una respuesta vieja no pisa la de un pedido posterior', async () => {
    const vieja = diferido()
    apiJson.mockReturnValueOnce(vieja.p).mockResolvedValueOnce({ alarms: [alarma('nueva')] })
    const p1 = useAlarmasStore.getState().cargar()
    await useAlarmasStore.getState().cargar()
    vieja.ok({ alarms: [alarma('vieja')] })
    await p1
    expect(useAlarmasStore.getState().activas?.map(a => a.device)).toEqual(['nueva'])
  })

  it('reconocer no falla si el ACK se guardó y solo la recarga falló', async () => {
    apiJson.mockResolvedValueOnce({ acked: 1 }).mockRejectedValueOnce(new Error('502'))
    await expect(useAlarmasStore.getState().reconocer(alarma('SAER 1'))).resolves.toBeUndefined()
    expect(useAlarmasStore.getState().error).toBe('502')
  })
})
