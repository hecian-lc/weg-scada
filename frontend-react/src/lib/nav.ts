// Pestañas de la barra (rediseño 2026-12): sin íconos. Comunicaciones pasa a una pestaña de Ajustes.
export type ItemNav = { to: string; label: string }

const ITEMS: (ItemNav & { visible?: (admin: boolean, hasModule: (m: string) => boolean) => boolean })[] = [
  { to: '/', label: 'Dashboard' },
  { to: '/diagramas', label: 'Diagramas', visible: (_, m) => m('unifilar') },
  { to: '/equipos', label: 'Equipos' },
  { to: '/historicos', label: 'Tendencias' },
  { to: '/alarmas', label: 'Alarmas' },
  { to: '/reportes', label: 'Reportes' },
  // El operador ve en Ajustes solo Comunicaciones (en solo lectura): sin ese módulo no tiene nada que ver ahí
  { to: '/ajustes', label: 'Ajustes', visible: (admin, m) => admin || m('comunicaciones') },
]

export function navVisible(admin: boolean, hasModule: (m: string) => boolean): ItemNav[] {
  return ITEMS.filter(i => !i.visible || i.visible(admin, hasModule)).map(({ to, label }) => ({ to, label }))
}

// Rutas viejas → nuevas, conservando el dibujo y la búsqueda. null si la ruta no es vieja.
export function rutaNueva(pathname: string, search: string): string | null {
  const u = /^\/unifilar(\/.*)?$/.exec(pathname)
  if (u) return `/diagramas${u[1] ?? ''}${search}`
  if (pathname === '/config') return `/ajustes${search}`
  if (pathname === '/comunicaciones') return '/ajustes?tab=comunicaciones'
  return null
}

// Celular (< 768 px): la barra muestra solo las fijas y el resto va a «Más ▾» (MenuMas marca «Más» si la vista
// actual está en el menú). Sirve para las pestañas de la app y para las subpestañas (Equipos).
export const NAV_FIJAS = ['/', '/equipos', '/alarmas']

export function repartirMas<T extends { key: string }>(items: T[], fijas: string[]) {
  const visibles = items.filter(i => fijas.includes(i.key))
  const resto = items.filter(i => !fijas.includes(i.key))
  return { visibles, resto }
}

// La pestaña de la app que corresponde a la ruta (/equipos?tab=… o /diagramas/x cuentan como su pestaña)
export function pestanaDe(pathname: string, items: ItemNav[]): string | null {
  return items.find(i => i.to === '/' ? pathname === '/' : pathname === i.to || pathname.startsWith(i.to + '/'))?.to ?? null
}
