import { describe, expect, test } from 'vitest'
import { seccionesAjustes, seccionPedida } from './ajustes'

const todos = () => true
const sin = (...faltan: string[]) => (m: string) => !faltan.includes(m)
const keys = (s: { key: string }[]) => s.map(x => x.key)

describe('seccionesAjustes', () => {
  test('operador: solo Comunicaciones · Estado, en solo lectura', () => {
    const s = seccionesAjustes('operador', todos)
    expect(s).toEqual([{ key: 'comunicaciones', label: 'Estado', grupo: 'Comunicaciones', soloLectura: true }])
  })
  test('operador sin el módulo comunicaciones: nada (acceso restringido)', () => {
    expect(seccionesAjustes('operador', sin('comunicaciones'))).toEqual([])
  })
  test('admin: los cinco grupos en orden, todo editable, sin Marca ni Conexión', () => {
    const s = seccionesAjustes('admin', todos)
    expect([...new Set(s.map(x => x.grupo))]).toEqual(['Equipos', 'Comunicaciones', 'Supervisión', 'Usuarios y correo', 'Sistema'])
    expect(s.every(x => !x.soloLectura)).toBe(true)
    expect(keys(s)).toContain('users')
    expect(keys(s)).not.toContain('brand')
    expect(keys(s)[0]).toBe('devices')
  })
  test('superadmin: además Marca, Conexión y Réplicas (esta, fuera de réplica)', () => {
    expect(keys(seccionesAjustes('superadmin', todos))).toEqual(expect.arrayContaining(['brand', 'conexion', 'replicas']))
    expect(keys(seccionesAjustes('superadmin', todos, true))).not.toContain('replicas')
  })
  test('módulos: sin caudales, unifilar, generadores, backup ni comunicaciones no aparecen sus secciones', () => {
    const k = keys(seccionesAjustes('admin', sin('caudales', 'unifilar', 'generadores', 'backup', 'comunicaciones')))
    for (const x of ['flow', 'campo', 'generadores', 'backups', 'comunicaciones', 'comms']) expect(k).not.toContain(x)
    expect(k).toContain('gateways')
  })
  test('réplica: equipos y supervisión en solo lectura salvo tarifas; sin backups', () => {
    const s = seccionesAjustes('admin', todos, true)
    const ro = (k: string) => s.find(x => x.key === k)?.soloLectura
    expect(ro('devices')).toBe(true); expect(ro('gateways')).toBe(true); expect(ro('alarms')).toBe(true)
    expect(ro('tarifas')).toBe(false); expect(ro('users')).toBe(false); expect(ro('comunicaciones')).toBe(false)
    expect(keys(s)).not.toContain('backups')
  })
})

describe('seccionPedida', () => {
  test('una sección que el rol no tiene cae en la primera que sí', () => {
    expect(seccionPedida('usuarios', seccionesAjustes('operador', todos))).toBe('comunicaciones')
    expect(seccionPedida('users', seccionesAjustes('operador', todos))).toBe('comunicaciones')
  })
  test('sin ?tab, la primera; con una válida, esa', () => {
    const s = seccionesAjustes('admin', todos)
    expect(seccionPedida(null, s)).toBe('devices')
    expect(seccionPedida('smtp', s)).toBe('smtp')
  })
  test('sin secciones: vacío', () => {
    expect(seccionPedida('users', [])).toBe('')
  })
})
