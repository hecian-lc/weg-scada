// Enlaces de comunicación que se muestran (pestaña Comunicaciones y gadget del Dashboard). Puro.
import type { AppConfig, CommConfig, CommState } from '../types'

const VACIO: CommConfig[] = []
// Selector estable para zustand 5: el mismo arreglo vacío mientras la configuración no llegó
export const selComms = (s: { config: AppConfig | null }): CommConfig[] => s.config?.comms ?? VACIO

// Sin los desactivados; un radioenlace con los dos extremos cargados se ve una vez (el primero de la lista):
// el otro extremo ya aparece como «Remoto». `unido`: extremo oculto → enlace visible.
export function enlacesVisibles(todos: CommConfig[], comms: Map<string, CommState>) {
  const lista = todos.filter(c => c.enabled !== false)
  const remotoDe = new Map<string, string>() // IP del remoto → enlace que lo muestra
  const unido = new Map<string, string>()
  for (const c of lista) {
    const dueno = remotoDe.get(c.ip)
    if (dueno) { unido.set(c.name, dueno); continue }
    const s = comms.get(c.name)
    if (s?.online && s.remotoIp) remotoDe.set(s.remotoIp, c.name)
  }
  return { lista, unido, visibles: lista.filter(c => !unido.has(c.name)) }
}

// Un enlace sin lectura todavía no cuenta ni como en línea ni como caído
export function conteoEnlaces(visibles: CommConfig[], comms: Map<string, CommState>) {
  const estado = visibles.map(c => comms.get(c.name)?.online)
  return { total: visibles.length, enLinea: estado.filter(o => o === true).length, caidos: estado.filter(o => o === false).length }
}
