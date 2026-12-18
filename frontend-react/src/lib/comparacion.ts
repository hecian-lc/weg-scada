// Día de la semana de una fecha AAAA-MM-DD (fecha local, sin pasar por UTC)
export function diaSemana(fecha: string): string {
  const [y, m, d] = fecha.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-AR', { weekday: 'long' })
}

// «−4 % que el jueves»: valor del día contra el del día anterior; vacío si falta alguno
export function notaComparacion(hoy: number | null | undefined, antes: number | null | undefined, fechaAntes: string, aEstaHora = false): string {
  if (hoy == null || antes == null || antes === 0) return ''
  const pct = Math.round(((hoy - antes) / Math.abs(antes)) * 100)
  const dia = `que el ${diaSemana(fechaAntes)}${aEstaHora ? ' a esta hora' : ''}`
  return pct === 0 ? `igual ${dia}` : `${pct > 0 ? '+' : '−'}${Math.abs(pct)} % ${dia}`
}

// Pérdida como % de la energía que entró por el medidor principal (la pérdida es entrada − salidas)
export function pctPerdida(loss: { main: string; energyKwh: number | null } | null | undefined, meters: { name: string; energyKwh: number | null }[]): number | null {
  const entrada = loss && meters.find(m => m.name === loss.main)?.energyKwh
  return loss?.energyKwh != null && entrada ? (loss.energyKwh / entrada) * 100 : null
}

// Tramo del día anterior para comparar: completo si el día ya terminó; si es el día en curso,
// desde las 00:00 hasta la misma hora (si no, hoy a las 10 «cae» 58 % contra un día entero)
export function rangoAnterior(fecha: string, ahora: number): { from: string; to: string; parcial: boolean } {
  const [y, m, d] = fecha.split('-').map(Number)
  const inicio = new Date(y, m - 1, d).getTime(), inicioAnt = new Date(y, m - 1, d - 1).getTime()
  const transcurrido = ahora - inicio
  const parcial = transcurrido < inicio - inicioAnt
  return { from: new Date(inicioAnt).toISOString(), to: new Date(parcial ? inicioAnt + Math.max(0, transcurrido) : inicio).toISOString(), parcial }
}
