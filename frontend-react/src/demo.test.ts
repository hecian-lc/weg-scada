import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Demo público (GitHub Pages, .github/workflows/demo.yml): compila con datos de prueba y no debe mostrar clientes
const leer = (ruta: string) => readFileSync(new URL(ruta, import.meta.url), 'utf8')

describe('demo público', () => {
  it('el modo demo compila con datos de prueba', () => {
    const env = leer('../.env.demo')
    expect(env).toMatch(/^VITE_DATA_MODE=mock$/m)
    expect(env).toMatch(/^VITE_DEMO=1$/m)
  })

  it('los datos de prueba no tienen nombres de clientes', () => {
    for (const f of ['./mock/drives.ts', './store/config.ts', './store/drives.ts', './views/Alarmas.tsx',
      './components/DemandaConfig.tsx', './views/config/CorreoTab.tsx', './views/config/BombasTab.tsx']) {
      expect(leer(f), f).not.toMatch(/agriplus|agrocaraya|tecno ?electric/i)
    }
  })

  it('la marca del demo no usa la del cliente por defecto', () => {
    const b = leer('./store/branding.ts')
    const demo = b.slice(b.indexOf('function marcaBase'), b.indexOf('type Result'))
    expect(demo).toContain("name: 'Planta demo'")
    expect(demo).toContain("footer: ''")
  })
})
