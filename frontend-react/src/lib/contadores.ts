// Contadores de la franja superior (marca v1.0.0): orden fijo alta · sin comunicación · baja.
// ponytail: derivados del estado en vivo (alta = falla, baja = alarma por umbral); pasar a /api/alarms/activas
// cuando entre el reconocimiento (etapa 2).
export type Contador = { prio: 'alta' | 'invalido' | 'baja'; n: number | null; que: string }

// conDato = ya llegó la primera lectura y la conexión está arriba; si no, n = null («—»), nunca 0.
export function contadoresPlanta(stats: { faults: number; offline: number; alarms: number }, metersOff: number, conDato: boolean): Contador[] {
  const n = (v: number) => (conDato ? v : null)
  return [
    { prio: 'alta', n: n(stats.faults), que: 'equipos en falla' },
    { prio: 'invalido', n: n(stats.offline + metersOff), que: 'equipos sin comunicación' },
    { prio: 'baja', n: n(stats.alarms), que: 'alarmas por umbral' },
  ]
}
