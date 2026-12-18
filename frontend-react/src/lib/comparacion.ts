// Día de la semana de una fecha AAAA-MM-DD (fecha local, sin pasar por UTC)
export function diaSemana(fecha: string): string {
  const [y, m, d] = fecha.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-AR', { weekday: 'long' })
}

// «−4 % que el jueves»: valor del día contra el del día anterior; vacío si falta alguno
export function notaComparacion(hoy: number | null | undefined, antes: number | null | undefined, fechaAntes: string): string {
  if (hoy == null || antes == null || antes === 0) return ''
  const pct = Math.round(((hoy - antes) / Math.abs(antes)) * 100)
  const dia = `que el ${diaSemana(fechaAntes)}`
  return pct === 0 ? `igual ${dia}` : `${pct > 0 ? '+' : '−'}${Math.abs(pct)} % ${dia}`
}
