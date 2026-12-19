import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiJson } from './api'

const responde = (cuerpo: string, status = 200) => vi.stubGlobal('fetch', async () => new Response(cuerpo, { status }))
afterEach(() => vi.unstubAllGlobals())

describe('apiJson', () => {
  it('devuelve el JSON del servidor', async () => {
    responde('[]')
    await expect(apiJson('/serie')).resolves.toEqual([])
  })
  it('un 200 que no es JSON es un error, no null', async () => {
    responde('<!doctype html><html></html>')
    await expect(apiJson('/serie')).rejects.toThrow('Respuesta inválida del servidor')
  })
  it('un error lleva el mensaje del servidor o el código HTTP', async () => {
    responde('{"error":"Sin permiso"}', 403)
    await expect(apiJson('/serie')).rejects.toThrow('Sin permiso')
    responde('<html></html>', 502)
    await expect(apiJson('/serie')).rejects.toThrow('HTTP 502')
  })
})
