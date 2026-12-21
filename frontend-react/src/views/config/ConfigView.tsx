import { useEffect, type JSX } from 'react'
import { useConfigStore } from '../../store/config'
import { useAuthStore } from '../../store/auth'
import { SkeletonTabla } from '../../components/ui/skeleton'
import BrandingTab from './BrandingTab'
import ConexionTab from './ConexionTab'
import ReplicasTab from './ReplicasTab'
import LicenciaTab from './LicenciaTab'
import ZonasTab from './ZonasTab'
import AlarmasTab from './AlarmasTab'
import BalanceTab from './BalanceTab'
import TarifasTab from './TarifasTab'
import UsuariosTab from './UsuariosTab'
import CorreoTab from './CorreoTab'
import BackupsTab from './BackupsTab'
import BombasTab from './BombasTab'
import MedidoresTab from './MedidoresTab'
import GatewaysTab from './GatewaysTab'
import CaudalimetrosTab from './CaudalimetrosTab'
import CampoTab from './CampoTab'
import GeneradoresTab from './GeneradoresTab'
import EnlacesTab from './EnlacesTab'
import Comunicaciones from '../Comunicaciones'
import { useSearchParams } from 'react-router'
import { useLicense } from '../../store/license'
import { useServerStore } from '../../store/server'
import { useAvisoSalida } from '../../components/config'
import { seccionesAjustes, seccionPedida } from '../../lib/ajustes'

export default function ConfigView() {
  const store = useConfigStore()
  const replica = useServerStore(s => s.replica)
  const rol = useAuthStore(s => s.role)
  const hasModule = useLicense(l => l.hasModule)
  // ?tab=… permite enlazar a una sección (p. ej. el aviso de backup de la App)
  const [params, setParams] = useSearchParams()
  const { confirmarSalida } = useAvisoSalida()

  useEffect(() => { if (!store.config) store.load() }, [])

  // Sin gate de contraseña propio: qué ve cada rol lo decide lib/ajustes (y el backend rechaza las escrituras del operador)

  // Con config ya cargada (falló una recarga tras un guardado) no se desmontan las secciones ni lo editado
  if (store.error && !store.config) {
    return <div role="alert" className="hlc-error justify-center py-16">Error al cargar configuración: {store.error}</div>
  }

  if (!store.config) {
    return <SkeletonTabla filas={8} />
  }

  const secciones = seccionesAjustes(rol ?? '', hasModule, replica)
  const tab = seccionPedida(params.get('tab'), secciones)
  const sec = secciones.find(x => x.key === tab)
  const grupos = [...new Set(secciones.map(x => x.grupo))]
  // Con cambios sin guardar, cambiar de sección pide confirmación (desmonta la edición)
  const ir = (t: string) => { if (t !== tab && confirmarSalida()) setParams({ tab: t }, { replace: true }) }

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
      <h1 className="sr-only">Ajustes</h1>
      {/* Celular y tablet: un desplegable con grupos en lugar del menú lateral, que apilaba toda la lista arriba del contenido */}
      <label className="hlc-campo hlc-campo--tactil lg:hidden">
        <span className="hlc-etiqueta">Sección</span>
        <select value={tab} onChange={e => ir(e.target.value)} className="hlc-desplegable">
          {grupos.map(g => (
            <optgroup key={g} label={g}>
              {secciones.filter(x => x.grupo === g).map(x => <option key={x.key} value={x.key}>{x.label}{x.soloLectura && !replica ? ' · solo lectura' : ''}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <nav aria-label="Secciones de ajustes" className="hlc-panel hidden shrink-0 flex-col gap-3 p-2 lg:sticky lg:top-2 lg:flex lg:w-60">
        {grupos.map(g => (
          <div key={g} className="flex flex-col gap-0.5">
            <span className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{g}</span>
            {secciones.filter(x => x.grupo === g).map(x => (
              <button key={x.key} type="button" onClick={() => ir(x.key)} aria-current={x.key === tab ? 'page' : undefined} className="hlc-sel hlc-sel--item">
                {x.label}
                {x.soloLectura && !replica && <span className="ml-auto text-[11px] text-muted-foreground">solo lectura</span>}
              </button>
            ))}
          </div>
        ))}
      </nav>

      <div className="min-w-0 flex-1 space-y-2">
        {replica && (
          <div className="border bg-muted/40 px-3 py-2 text-sm">
            Servidor réplica: equipos, zonas y balance se sincronizan desde planta y son solo lectura.
            Usuarios, correo y marca son de este servidor.
          </div>
        )}
        {/* fieldset disabled deshabilita inputs y botones (incl. Switch y Select de Radix, que son <button>) */}
        {sec && <fieldset key={sec.key} disabled={sec.soloLectura} className="min-w-0">{SECCION[sec.key]?.(sec.soloLectura)}</fieldset>}
      </div>
    </div>
  )
}

// Contenido de cada sección de lib/ajustes
const SECCION: Record<string, (soloLectura: boolean) => JSX.Element> = {
  devices: () => <BombasTab />,
  meters: () => <MedidoresTab />,
  flow: () => <CaudalimetrosTab />,
  campo: () => <CampoTab />,
  generadores: () => <GeneradoresTab />,
  comunicaciones: ro => <Comunicaciones soloLectura={ro} />,
  gateways: () => <GatewaysTab />,
  comms: () => <EnlacesTab />,
  alarms: () => <AlarmasTab />,
  zones: () => <ZonasTab />,
  balance: () => <BalanceTab />,
  tarifas: () => <TarifasTab />,
  users: () => <UsuariosTab />,
  smtp: () => <CorreoTab />,
  licencia: () => <LicenciaTab />,
  backups: () => <BackupsTab />,
  brand: () => <BrandingTab />,
  conexion: () => <ConexionTab />,
  replicas: () => <ReplicasTab />,
}
