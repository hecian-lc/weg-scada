// Modelos que se pueden dar de alta en Ajustes. Los formularios de alta de reconectadores, reguladores y generadores
// usan esta misma lista (MODELOS_UI); al sumar un modelo a un formulario, se suma acá.
export const MODELOS_UI = {
  reco: [['pmsetu', 'Schneider ADVC (U-Series)'], ['otro', 'Otro']],
  reg: [['tsea', 'TSEA'], ['tsea-dnp3', 'TSEA (DNP3)'], ['tapelectro', 'Tapelectro'], ['otro', 'Otro']],
  gen: [['dse8610', 'Deep Sea DSE 8610 MKII'], ['il4', 'ComAp InteliLite 4 (AMF9/20/25)'], ['hgm6120', 'SmartGen HGM6120NC'], ['otro', 'Otro']],
}

// seccion: pestaña de Ajustes donde se agrega
export interface GrupoCompatible { titulo: string; seccion: string; modelos: { nombre: string; proto: string }[] }

const deCampo = (kind: keyof typeof MODELOS_UI) => MODELOS_UI[kind].filter(([id]) => id !== 'otro').map(([id, nombre]) => ({ nombre, proto: id.endsWith('-dnp3') ? 'DNP3' : 'Modbus TCP' }))

export const COMPATIBLES: GrupoCompatible[] = [
  { titulo: 'Variadores', seccion: 'devices', modelos: [{ nombre: 'WEG CFW900', proto: 'Modbus TCP o por gateway' }] },
  { titulo: 'Arrancadores suaves', seccion: 'devices', modelos: [{ nombre: 'WEG SSW900', proto: 'Modbus por gateway' }] },
  { titulo: 'Medidores', seccion: 'meters', modelos: [{ nombre: 'Schneider PM8000', proto: 'Modbus TCP' }, { nombre: 'Schneider PM7400', proto: 'Modbus TCP' }] },
  { titulo: 'Reconectadores', seccion: 'campo', modelos: deCampo('reco') },
  { titulo: 'Reguladores de tensión', seccion: 'campo', modelos: deCampo('reg') },
  { titulo: 'Generadores', seccion: 'generadores', modelos: deCampo('gen') },
  { titulo: 'Caudalímetros', seccion: 'flow', modelos: [{ nombre: 'TUF-2000', proto: 'Modbus por gateway' }] },
  { titulo: 'Gateways', seccion: 'gateways', modelos: [{ nombre: 'PLC M241', proto: 'Modbus TCP, por slot' }, { nombre: 'ADAM4572', proto: 'Modbus TCP a RS-485, por id' }] },
  { titulo: 'Enlaces', seccion: 'comms', modelos: [{ nombre: 'Ubiquiti airMAX', proto: 'SNMP' }, { nombre: 'Teltonika RUT', proto: 'SNMP' }] },
]

const normal = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
// Busca por modelo, marca, protocolo o tipo, sin acentos; cada palabra tiene que aparecer
export function buscarCompatibles(texto: string): GrupoCompatible[] {
  const palabras = normal(texto).split(/\s+/).filter(Boolean)
  return COMPATIBLES.map(g => ({ ...g, modelos: g.modelos.filter(m => { const t = normal(`${g.titulo} ${m.nombre} ${m.proto}`); return palabras.every(p => t.includes(p)) }) }))
    .filter(g => g.modelos.length)
}
