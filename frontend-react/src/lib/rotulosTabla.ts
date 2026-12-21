// Rótulo de cada celda de una fila, para verla como ficha (ver MarcoTabla). null = ocupa todo el ancho sin rótulo:
// celdas que abarcan varias columnas (avisos, grupos) y columnas sin encabezado (acciones).
export function rotulosDeFila(encabezados: readonly string[], anchos: readonly number[]): (string | null)[] {
  let col = 0
  return anchos.map((n) => {
    const r = n === 1 ? encabezados[col] || null : null
    col += n
    return r
  })
}
