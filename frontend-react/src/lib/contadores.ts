// Contadores de la franja superior (marca v1.0.0): orden fijo alta · sin comunicación · baja; media entre alta y sin
// comunicación solo si hay alguna. conteo null = sin dato («—»), nunca 0.
import type { Conteo } from './alarmas'

export type Contador = { prio: 'alta' | 'media' | 'invalido' | 'baja'; n: number | null; que: string }

export function contadoresPlanta(conteo: Conteo | null): Contador[] {
  const n = (k: keyof Conteo) => (conteo ? conteo[k] : null)
  return [
    { prio: 'alta' as const, n: n('alta'), que: 'alarmas altas' },
    ...(conteo?.media ? [{ prio: 'media' as const, n: conteo.media, que: 'alarmas medias' }] : []),
    { prio: 'invalido' as const, n: n('invalido'), que: 'equipos sin comunicación' },
    { prio: 'baja' as const, n: n('baja'), que: 'alarmas bajas' },
  ]
}
