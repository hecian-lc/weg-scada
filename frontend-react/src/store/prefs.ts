// Preferencias por usuario guardadas en el servidor (/api/prefs): layout del Dashboard y «Mis gráficos».
import { create } from 'zustand'
import { toast } from 'sonner'
import { apiJson } from '@/lib/api'
import type { Layout } from '@/lib/gadgets'
import type { Grafico } from '@/lib/misGraficos'

type Clave = 'dashboard' | 'misGraficos'
type Valor = { dashboard: Layout; misGraficos: Grafico[] }

export const claveLocalGraficos = (user: string) => `weg_mis_graficos:${user || 'anon'}`

// Lo que hay que subir desde el navegador: solo si el servidor no tiene nada y lo local es una lista no vacía
export function migrarMisGraficos(user: string, servidor: Grafico[] | null, leerLocal: (k: string) => string | null): Grafico[] | null {
  if (servidor !== null) return null
  try {
    const g = JSON.parse(leerLocal(claveLocalGraficos(user)) || '[]')
    return Array.isArray(g) && g.length ? g : null
  } catch { return null }
}

// Modo de prueba (desarrollo y demo público): sin servidor, las preferencias quedan en memoria
const esMock = () => ((import.meta.env.VITE_DATA_MODE as string) || 'mock') === 'mock'

let carga = 0   // token: una respuesta de una carga vieja (otro usuario) se descarta
const put = (ruta: string, v: unknown) => esMock() ? Promise.resolve() : apiJson(ruta, { method: 'PUT', body: JSON.stringify(v) })
const del = (ruta: string) => esMock() ? Promise.resolve() : apiJson(ruta, { method: 'DELETE' })

interface PrefsState {
  estado: 'cargando' | 'listo' | 'error'
  dashboard: Layout | null
  misGraficos: Grafico[] | null
  defecto: Layout | null
  cargar: (user: string) => Promise<void>
  guardar: <K extends Clave>(clave: K, v: Valor[K]) => Promise<void>
  borrar: (clave: Clave) => Promise<void>
  guardarDefecto: (l: Layout) => Promise<void>
  borrarDefecto: () => Promise<void>
}

export const usePrefs = create<PrefsState>((set) => ({
  estado: 'cargando', dashboard: null, misGraficos: null, defecto: null,

  async cargar(user) {
    const mia = ++carga
    set({ estado: 'cargando', dashboard: null, misGraficos: null, defecto: null })
    if (esMock()) { set({ estado: 'listo' }); return }
    try {
      const d = await apiJson<{ dashboard: Layout | null; misGraficos: Grafico[] | null; defecto?: { dashboard: Layout | null } }>('/prefs')
      if (mia !== carga) return
      let misGraficos = d.misGraficos ?? null
      const subir = migrarMisGraficos(user, misGraficos, k => { try { return localStorage.getItem(k) } catch { return null } })
      if (subir) {
        try { await put('/prefs/misGraficos', subir); misGraficos = subir } catch { /* se reintenta en la próxima carga */ }
        if (mia !== carga) return
      }
      set({ estado: 'listo', dashboard: d.dashboard ?? null, misGraficos, defecto: d.defecto?.dashboard ?? null })
    } catch {
      if (mia !== carga) return
      set({ estado: 'error' })
      toast.error('No se pudieron cargar tus preferencias')
    }
  },

  async guardar(clave, v) {
    await put(`/prefs/${clave}`, v)
    set({ [clave]: v } as Partial<PrefsState>)
  },
  async borrar(clave) {
    await del(`/prefs/${clave}`)
    set({ [clave]: null } as Partial<PrefsState>)
  },
  async guardarDefecto(l) {
    await put('/prefs/defecto/dashboard', l)
    set({ defecto: l })
  },
  async borrarDefecto() {
    await del('/prefs/defecto/dashboard')
    set({ defecto: null })
  },
}))
