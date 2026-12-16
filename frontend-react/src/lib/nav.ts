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
