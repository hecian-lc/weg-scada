import { describe, expect, it } from 'vitest'
import { navVisible, rutaNueva } from './nav'

const todos = () => true
const sin = (...m: string[]) => (x: string) => !m.includes(x)

describe('navVisible', () => {
  it('admin con todos los módulos: el orden del rediseño, sin Comunicaciones en la barra', () => {
    expect(navVisible(true, todos).map(i => i.label))
      .toEqual(['Dashboard', 'Diagramas', 'Equipos', 'Tendencias', 'Alarmas', 'Reportes', 'Ajustes'])
  })

  it('las rutas nuevas son /diagramas y /ajustes', () => {
    const to = Object.fromEntries(navVisible(true, todos).map(i => [i.label, i.to]))
    expect(to).toMatchObject({ Dashboard: '/', Diagramas: '/diagramas', Tendencias: '/historicos', Ajustes: '/ajustes' })
  })

  it('el operador ve Ajustes solo si tiene el módulo de comunicaciones (lo único que ve ahí)', () => {
    expect(navVisible(false, todos).map(i => i.label)).toContain('Ajustes')
    expect(navVisible(false, sin('comunicaciones')).map(i => i.label)).not.toContain('Ajustes')
    expect(navVisible(true, sin('comunicaciones')).map(i => i.label)).toContain('Ajustes')
  })

  it('sin el módulo unifilar no aparece Diagramas', () => {
    expect(navVisible(true, sin('unifilar')).map(i => i.label)).not.toContain('Diagramas')
  })
})

describe('rutaNueva (enlaces viejos)', () => {
  it('unifilar pasa a diagramas y conserva el dibujo y la búsqueda', () => {
    expect(rutaNueva('/unifilar', '')).toBe('/diagramas')
    expect(rutaNueva('/unifilar/sala-1', '?equipo=M1&sala=1')).toBe('/diagramas/sala-1?equipo=M1&sala=1')
  })

  it('config pasa a ajustes y conserva la pestaña', () => {
    expect(rutaNueva('/config', '?tab=backups')).toBe('/ajustes?tab=backups')
    expect(rutaNueva('/config', '')).toBe('/ajustes')
  })

  it('comunicaciones pasa a la pestaña de Ajustes', () => {
    expect(rutaNueva('/comunicaciones', '')).toBe('/ajustes?tab=comunicaciones')
  })

  it('una ruta que no es vieja no cambia', () => {
    expect(rutaNueva('/unifilares', '')).toBeNull()
    expect(rutaNueva('/equipos', '')).toBeNull()
  })
})
