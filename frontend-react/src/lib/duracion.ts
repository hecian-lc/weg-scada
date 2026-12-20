// 47 s → «< 1 min», 12 min, 3 h 12 min, 2 d 4 h
export function fmtDuracion(ms: number): string {
  const m = Math.floor(ms / 60e3)
  if (m < 1) return '< 1 min'
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} h ${m % 60} min`
  return `${Math.floor(h / 24)} d ${h % 24} h`
}

// Desde cuándo: la hora si es de hoy; si no, con la fecha
export const desdeTxt = (ms: number): string => {
  const d = new Date(ms)
  const hora = d.toLocaleTimeString('es-PY', { hour: '2-digit', minute: '2-digit', hour12: false })
  return d.toDateString() === new Date().toDateString() ? hora : `${d.toLocaleDateString('es-PY', { day: '2-digit', month: '2-digit' })} ${hora}`
}
