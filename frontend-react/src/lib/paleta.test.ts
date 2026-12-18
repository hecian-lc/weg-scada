import { describe, expect, test } from 'vitest'
import { aplicarPaleta, colorDeSerie, difPaleta, faseDeIndice, paletaEfectiva, PALETA_DEFECTO, colorSerie, guionSerie } from './paleta'

// style falso: vitest corre sin DOM
function estiloFalso() {
  const m = new Map<string, string>()
  return {
    setProperty: (k: string, v: string | null) => void m.set(k, v ?? ''),
    removeProperty: (k: string) => (m.delete(k), ''),
    getPropertyValue: (k: string) => m.get(k) ?? '',
  }
}

describe('paleta', () => {
  test('regla fase → magnitud → serie', () => {
    expect(colorDeSerie({ fase: 'B', magnitud: 'corriente', indice: 3 })).toBe('var(--fase-b)')
    expect(colorDeSerie({ magnitud: 'corriente', indice: 3 })).toBe('var(--mag-corriente)')
    expect(colorDeSerie({ indice: 9 })).toBe('var(--serie-2)')
  })
  test('faseDeIndice es cíclico', () => {
    expect([0, 1, 2, 3].map(faseDeIndice)).toEqual(['A', 'B', 'C', 'A'])
  })
  test('paletaEfectiva mezcla y descarta inválidos', () => {
    const p = paletaEfectiva({ fase: { a: '#112233', b: 'rojo' }, series: [null, '#abcdef'] })
    expect(p.fase.a).toBe('#112233'); expect(p.fase.b).toBe(PALETA_DEFECTO.fase.b)
    expect(p.series[1]).toBe('#abcdef'); expect(p.series[0]).toBe(PALETA_DEFECTO.series[0])
  })
  test('aplicarPaleta escribe solo lo personalizado y lo quita al restaurar', () => {
    const st = estiloFalso()
    aplicarPaleta({ magnitud: { tension: '#000000' }, series: [null, '#abcdef'] }, st)
    expect(st.getPropertyValue('--mag-tension')).toBe('#000000')
    expect(st.getPropertyValue('--serie-2')).toBe('#abcdef')
    expect(st.getPropertyValue('--serie-1')).toBe('')
    aplicarPaleta(null, st)
    expect(st.getPropertyValue('--mag-tension')).toBe('')
    expect(st.getPropertyValue('--serie-2')).toBe('')
  })
  test('difPaleta: restaurar todo → null; clave revertida → null; clave nueva → valor', () => {
    expect(difPaleta({ consigna: '#111111' }, {})).toBeNull()
    expect(difPaleta({ fase: { a: '#111111', b: '#222222' } }, { fase: { a: '#111111' } })?.fase).toEqual({ a: '#111111', b: null })
    expect(difPaleta({}, { magnitud: { caudal: '#333333' } })?.magnitud).toEqual({ caudal: '#333333' })
    expect(difPaleta({ series: [null, '#444444'] }, { consigna: '#555555' })).toMatchObject({ consigna: '#555555', series: [null, null] })
  })
})

// Distancia CIE76 en Lab: menos de 25 se confunde a simple vista con un color de estado
function lab(h: string) {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92 })
  const F = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const x = F((r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047), y = F(r * 0.2126 + g * 0.7152 + b * 0.0722), z = F((r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
const dist = (a: string, b: string) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]))

describe('paleta de datos', () => {
  // alta, media, baja, sin comunicación y marcha, en claro y en oscuro (marca/hecian-estados.css e index.css)
  const ESTADOS = ['#C4122F', '#D96A00', '#E2B100', '#1C8FCC', '#1E7B34', '#FF6B7A', '#F28C28', '#E8C547', '#6CC4F0', '#3FB950']
  test('ningún color de gráfico se confunde con un color de estado', () => {
    const p = PALETA_DEFECTO
    const todos = [...Object.values(p.fase), ...Object.values(p.magnitud), p.consigna, ...p.series]
    for (const c of todos) for (const e of ESTADOS) expect(dist(c, e), `${c} contra ${e}`).toBeGreaterThan(25)
  })
})

describe('trazo por serie', () => {
  test('nunca dos series con el mismo color y el mismo trazo (hasta 24 series)', () => {
    const pares = Array.from({ length: 24 }, (_, i) => `${colorSerie(i)}|${guionSerie(i)}`)
    expect(new Set(pares).size).toBe(24)
  })
  test('las tres primeras son continua, rayada y punteada', () => {
    expect([0, 1, 2].map(guionSerie)).toEqual([undefined, '6 3', '2 3'])
  })
})
