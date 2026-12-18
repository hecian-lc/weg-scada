// Secciones de Ajustes según el rol, los módulos de la licencia y si el servidor es réplica.
// El operador ve solo el estado de las comunicaciones, en solo lectura (escribir otra ?tab= no muestra nada más).
// En réplica, lo que se sincroniza desde planta (equipos, enlaces y supervisión menos tarifas) es solo lectura.
export interface SeccionAjustes { key: string; label: string; grupo: string; soloLectura: boolean }

export function seccionesAjustes(rol: string, hasModule: (m: string) => boolean, replica = false): SeccionAjustes[] {
  const admin = rol === 'admin' || rol === 'superadmin', superadmin = rol === 'superadmin'
  if (!admin) return hasModule('comunicaciones') ? [{ key: 'comunicaciones', label: 'Estado', grupo: 'Comunicaciones', soloLectura: true }] : []
  const s = (grupo: string, key: string, label: string, si = true, sincronizada = false): SeccionAjustes[] =>
    si ? [{ key, label, grupo, soloLectura: replica && sincronizada }] : []
  return [
    ...s('Equipos', 'devices', 'Bombas', true, true),
    ...s('Equipos', 'meters', 'Medidores', true, true),
    ...s('Equipos', 'flow', 'Caudalímetros', hasModule('caudales'), true),
    ...s('Equipos', 'campo', 'Reconectadores y reguladores', hasModule('unifilar'), true),
    ...s('Equipos', 'generadores', 'Generadores', hasModule('generadores'), true),
    ...s('Comunicaciones', 'comunicaciones', 'Estado', hasModule('comunicaciones')),
    ...s('Comunicaciones', 'gateways', 'Gateways', true, true),
    ...s('Comunicaciones', 'comms', 'Enlaces', hasModule('comunicaciones'), true),
    ...s('Supervisión', 'alarms', 'Alarmas', true, true),
    ...s('Supervisión', 'zones', 'Zonas de gauges', true, true),
    ...s('Supervisión', 'balance', 'Balance', true, true),
    ...s('Supervisión', 'tarifas', 'Tarifas'),
    ...s('Usuarios y correo', 'users', 'Usuarios'),
    ...s('Usuarios y correo', 'smtp', 'Correo'),
    ...s('Sistema', 'licencia', 'Licencia'),
    ...s('Sistema', 'backups', 'Backups', hasModule('backup') && !replica),
    ...s('Sistema', 'brand', 'Marca', superadmin),
    ...s('Sistema', 'conexion', 'Conexión', superadmin),
    ...s('Sistema', 'replicas', 'Réplicas', superadmin && !replica),
  ]
}

// La sección pedida por ?tab= si el rol la tiene; si no, la primera (los enlaces viejos siguen andando)
export function seccionPedida(tab: string | null, secciones: SeccionAjustes[]): string {
  return secciones.find(x => x.key === tab)?.key ?? secciones[0]?.key ?? ''
}
