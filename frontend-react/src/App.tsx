import { lazy, Suspense, useEffect, useState, Component, type ReactNode, type ErrorInfo } from 'react'
import { Routes, Route, NavLink, Navigate, useLocation, useSearchParams, useNavigate } from 'react-router'
import { Lock, WifiOff, SlidersHorizontal } from 'lucide-react'
import StatusBar, { Reloj } from './components/StatusBar'
import MenuUsuario from './components/MenuUsuario'
import { navVisible, rutaNueva, repartirMas, pestanaDe, NAV_FIJAS } from './lib/nav'
import MenuMas from './components/MenuMas'
import { Button } from './components/ui/button'
import { cn } from './lib/utils'
import { useDrivesStore } from './store/drives'
import { useConfigStore } from './store/config'
import { useAuthStore, isAdminRole } from './store/auth'
import { useBrandingStore } from './store/branding'
import { useServerStore } from './store/server'
import { useLicense, motivoTexto } from './store/license'
import { useBackup } from './store/backup'
import { usePrefs } from './store/prefs'
import { useUnifilarStore } from './store/unifilar'
import { avisosLicencia } from './lib/licenciaAvisos'
import AvisosLicencia from './components/AvisosLicencia'
import { Card } from './components/ui/card'
import ReplicaBadge from './components/ReplicaBadge'
import { SkeletonVista, BarraCarga } from './components/ui/skeleton'
import Tutorial, { tutorialVisto } from './components/Tutorial'
import AcercaDe from './components/AcercaDe'
import { FirmaPie } from './components/FirmaHecian'
import Dashboard from './views/Dashboard'
import Login from './views/Login'

// Pestaña abierta desde antes de un update: pide chunks de la versión vieja, que ya no existen.
// Se recarga una sola vez (marca en sessionStorage, vale 1 min) para tomar el index.html nuevo.
function esChunkViejo(e: unknown) {
  return /dynamically imported module|Importing a module script failed|error loading dynamically/i.test((e as Error)?.message ?? '')
}
function recargarUnaVez() {
  try {
    if (Date.now() - Number(sessionStorage.getItem('weg_recarga_chunk') || 0) < 60_000) return false
    sessionStorage.setItem('weg_recarga_chunk', String(Date.now()))
  } catch { return false }
  location.reload()
  return true
}

class RouteErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null }
  static getDerivedStateFromError(e: Error) { return { error: e } }
  componentDidCatch(e: Error, info: ErrorInfo) {
    if (esChunkViejo(e) && recargarUnaVez()) return
    console.error('[RouteErrorBoundary]', e, info)
  }
  render() {
    if (this.state.error) {
      const msg = (this.state.error as Error).message
      return (
        <div className="flex flex-col items-center justify-center h-full gap-3 py-16">
          <div className="text-lg font-bold">Error al cargar la vista</div>
          <pre className="text-xs bg-muted p-3 rounded-sm max-w-xl overflow-auto">{msg}</pre>
          <Button variant="outline" onClick={() => this.setState({ error: null })}>Reintentar</Button>
        </div>
      )
    }
    return this.props.children
  }
}

// Vistas en chunks aparte. Tras el login se bajan en segundo plano (y al pasar el mouse por
// el menú), así cambiar de pestaña no espera la descarga.
const vistas = {
  historicos: () => import('./views/Historicos'),
  medidor: () => import('./views/MedidorDetalle'),
  reportes: () => import('./views/Reportes'),
  alarmas: () => import('./views/Alarmas'),
  config: () => import('./views/config/ConfigView'),
  unifilar: () => import('./views/Unifilar'),
  motor: () => import('./views/MotorDetalle'),
  equipos: () => import('./views/Equipos'),
  campo: () => import('./views/CampoEquipo'),
}
const Historicos    = lazy(vistas.historicos)
const MedidorDetalle = lazy(vistas.medidor)
const Reportes      = lazy(vistas.reportes)
const Alarmas       = lazy(vistas.alarmas)
const Config        = lazy(vistas.config)
const Unifilar      = lazy(vistas.unifilar)
const MotorDetalle  = lazy(vistas.motor)
const Equipos       = lazy(vistas.equipos)
const CampoEquipo   = lazy(vistas.campo)
// import() repetido no vuelve a bajar nada; el catch evita «unhandled rejection» si falla la red
const precargar = (f?: () => Promise<unknown>) => { f?.().catch(() => {}) }

// Vista que precarga cada pestaña (las pestañas salen de lib/nav)
const PRECARGA: Record<string, () => Promise<unknown>> = {
  '/diagramas': vistas.unifilar, '/equipos': vistas.equipos, '/alarmas': vistas.alarmas,
  '/historicos': vistas.historicos, '/reportes': vistas.reportes,
}

// Enlaces viejos (/unifilar…, /config, /comunicaciones): a la ruta nueva, con el dibujo y la búsqueda
function RutaVieja() {
  const { pathname, search } = useLocation()
  return <Navigate to={rutaNueva(pathname, search) ?? '/'} replace />
}

// Vista para operador que intenta entrar a una ruta solo-admin
function NoAutorizado() {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-3 text-muted-foreground py-16">
      <Lock className="h-10 w-10 opacity-40" />
      <div className="text-lg font-semibold">Acceso restringido</div>
      <p className="text-sm">Ajustes solo está disponible para el rol administrador.</p>
    </div>
  )
}

export default function App() {
  const connect = useDrivesStore(s => s.connect)
  const disconnect = useDrivesStore(s => s.disconnect)
  const connected = useDrivesStore(s => s.connected)
  const loadConfig = useConfigStore(s => s.load)
  const configLoaded = useConfigStore(s => s.config)
  const authed = useAuthStore(s => s.authed)
  const role = useAuthStore(s => s.role)
  const user = useAuthStore(s => s.user)
  const isAdmin = isAdminRole(role)
  const hasModule = useLicense(s => s.hasModule)
  const lic = useLicense(s => s.lic)
  // Personalizar el Dashboard: ícono al final de la barra, solo en el Dashboard (?personalizar=1 activa la edición)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const prefsError = usePrefs(s => s.estado === 'error')
  const visibleNav = navVisible(isAdmin, hasModule)
  // Ajustes: qué secciones ve cada rol lo decide lib/ajustes (el operador, solo Comunicaciones en solo lectura)
  const ajustes = isAdmin || hasModule('comunicaciones') ? <Config /> : <NoAutorizado />
  const precargaDe = (to: string) => to === '/ajustes' ? vistas.config : PRECARGA[to]
  const logoUrl = useBrandingStore(s => s.logoUrl)
  const brandName = useBrandingStore(s => s.name)
  const brandFooter = useBrandingStore(s => s.footer)

  // Marca pública: se carga una vez, antes del login
  useEffect(() => { useBrandingStore.getState().load() }, [])

  const replica = useServerStore(s => s.replica)
  useEffect(() => { if (authed) { useServerStore.getState().load(); useLicense.getState().load() } }, [authed])
  // Preferencias del usuario (layout del Dashboard, Mis gráficos): se recargan si cambia el usuario
  useEffect(() => {
    if (authed) usePrefs.getState().cargar(user)
    else usePrefs.setState({ estado: 'cargando', dashboard: null, misGraficos: null, defecto: null })   // al salir no queda nada del usuario anterior
  }, [authed, user])

  // Aviso de backup con errores: solo admin/superadmin con el módulo, fuera de réplica (la pestaña Backups recarga el estado)
  const backupVisible = authed && isAdmin && !!lic && hasModule('backup') && !replica
  useEffect(() => { if (backupVisible) useBackup.getState().load() }, [backupVisible])
  const backupUltima = useBackup(s => s.info?.estado?.ultima)
  const backupErr = backupVisible ? (['config', 'historico'] as const).filter(p => backupUltima?.[p]?.ok === false && backupUltima?.[p]?.error !== 'otro backup en curso') : [] // salteado por lock: no es error

  // Conectar MQTT y cargar config solo con sesion activa (issues #3/#4 de la
  // revision): antes corria una vez pre-login (config daba 401 y nunca se
  // recargaba) y el websocket quedaba abierto incluso deslogueado.
  useEffect(() => {
    if (!authed) return
    connect()
    if (!configLoaded) loadConfig()
    return () => disconnect()
  }, [authed])

  // Tutorial: solo la primera vez de cada usuario (con la licencia ya cargada, que define las pestañas) y con «?»
  const [tutorial, setTutorial] = useState(false)
  const [acerca, setAcerca] = useState(false)
  useEffect(() => {
    if (!authed || !lic || tutorialVisto(user)) return
    const t = setTimeout(() => setTutorial(true), 600)
    return () => clearTimeout(t)
  }, [authed, !!lic, user])

  // Precarga en segundo plano: las vistas del menú visibles (y sus vecinas de detalle) y los datos del unifilar
  useEffect(() => {
    if (!authed || !lic) return
    const ric = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1500))
    const cic = window.cancelIdleCallback ?? clearTimeout
    const h = ric(() => {
      visibleNav.forEach(i => precargar(precargaDe(i.to)))
      ;[vistas.campo, vistas.motor, vistas.medidor].forEach(precargar)
      if (hasModule('unifilar') && !useUnifilarStore.getState().data) useUnifilarStore.getState().cargar()
    })
    return () => cic(h as number)
  }, [authed, !!lic, isAdmin])

  if (!authed) return <Login />

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {tutorial && <Tutorial user={user} onClose={() => setTutorial(false)} />}
      <AcercaDe open={acerca} onClose={() => setAcerca(false)} />
      {/* Franja superior de 60 px (rediseño 2026-12): marca del cliente a la izquierda; a la derecha, lo anormal
          (réplica, «Reconectando»), los contadores, la hora y el menú de usuario */}
      <header className="bg-card shrink-0 z-20 border-b border-border">
        <div className="h-14 sm:h-[60px] px-3 sm:px-6 flex items-center gap-2.5 sm:gap-4">
          <div className="h-7 sm:h-8 bg-white border border-border rounded-sm px-1.5 sm:px-2.5 flex items-center shrink-0">
            <img src={logoUrl} alt={brandName} className="h-4 sm:h-5 w-auto max-w-[140px] object-contain" />
          </div>
          <span className="hidden md:block font-titulo text-xl font-semibold whitespace-nowrap">Planta de bombeo</span>
          <div className="ml-auto flex items-center gap-2.5 sm:gap-7">
            {replica && <ReplicaBadge />}
            {/* Solo se muestra lo anormal: la conexión caída (los contadores pasan a «—») */}
            {!connected && (
              <span role="status" aria-live="polite" className="flex items-center gap-2 h-8 px-2.5 border border-border rounded-sm text-[13px] font-semibold">
                <WifiOff aria-hidden className="h-4 w-4 hlc-texto-invalido" /><span className="max-sm:sr-only">Reconectando</span>
              </span>
            )}
            <div data-tour="estado" className="franja-contadores"><StatusBar /></div>
            <div className="hidden sm:block"><Reloj /></div>
            <MenuUsuario onAyuda={() => setTutorial(true)} onAcercaDe={() => setAcerca(true)} backupErr={backupErr.length > 0} />
          </div>
        </div>
        {/* Celular: Dashboard, Equipos, Alarmas y «Más ▾» con el resto (sin desplazamiento, así el menú no se recorta) */}
        <nav className="nav-app flex gap-1 max-md:gap-0 px-1 sm:px-4 border-t border-border md:overflow-x-auto md:overflow-y-hidden" aria-label="Navegación principal">
          {visibleNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              data-tour={`nav-${item.to}`}
              onMouseEnter={() => precargar(precargaDe(item.to))}
              onFocus={() => precargar(precargaDe(item.to))}
              className={({ isActive }) => cn('hlc-sel hlc-sel--pestana pestana-app shrink-0', isActive && 'is-sel', !NAV_FIJAS.includes(item.to) && 'max-md:hidden')}
            >
              {item.label}
            </NavLink>
          ))}
          <MenuMas etiqueta="Más secciones" activa={pestanaDe(pathname, visibleNav)}
            items={repartirMas(visibleNav.map(i => ({ key: i.to, label: i.label })), NAV_FIJAS).resto}
            onElegir={to => navigate(to)}
            claseBoton={activo => cn('hlc-sel hlc-sel--pestana pestana-app', activo && 'is-sel')} />
          {pathname === '/' && (
            // el title va en un span: el Button deshabilitado tiene pointer-events-none y no muestra tooltip
            <span className="ml-auto sticky right-0 flex items-center pl-2 bg-card" title={prefsError ? 'No se pudieron cargar tus preferencias' : 'Personalizar dashboard'}>
              <Button variant="ghost" size="icon" aria-label="Personalizar dashboard" aria-pressed={params.has('personalizar')}
                disabled={prefsError || params.has('personalizar')} className="aria-pressed:bg-muted"
                onClick={() => setParams({ personalizar: '1' }, { replace: true })}>
                <SlidersHorizontal className="h-4 w-4" />
              </Button>
            </span>
          )}
        </nav>
      </header>

      <div className="flex-1 flex min-h-0">
        <div className="flex-1 flex flex-col min-w-0">
          <main className="flex-1 p-2 overflow-auto">
            {/* Vencimientos: los ve todo usuario en la demo; la réplica hereda la de planta */}
            {/* Licencia vencida (modo básico): franja arriba, a todo el ancho. Pruebas y vencimiento cercano: tarjeta al costado */}
            {lic && !lic.ok && avisosLicencia(lic).map(a => (
              <Card key={a} className="px-4 py-2.5 mb-4 text-sm font-medium border-foreground/40">{a}</Card>
            ))}
            {lic?.ok && <AvisosLicencia avisos={avisosLicencia(lic)} />}
            {lic && !lic.ok && lic.motivo !== 'vencida' && (
              <Card className="px-4 py-2.5 mb-4 text-sm font-medium border-foreground/40">
                {replica ? 'La licencia de planta no incluye réplica o todavía no se bajó' : `Sin licencia (${motivoTexto(lic.motivo)})`}
              </Card>
            )}
            <RouteErrorBoundary>
            {/* Suspense afuera y fijo: al cambiar de vista React deja la anterior hasta tener la nueva
                (la navegación va en transición). Con el límite adentro del div con key, cada cambio
                montaba un Suspense nuevo: mostraba el esqueleto y retenía la vista ~300 ms. */}
            <Suspense fallback={<><BarraCarga /><SkeletonVista /></>}>
            <div key={pathname.split('/')[1]} className="vista-entra h-full">
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/equipos" element={<Equipos />} />
                <Route path="/campo/:name" element={<CampoEquipo />} />
                <Route path="/generadores" element={<Navigate to="/equipos?tab=generadores" replace />} />
                <Route path="/generadores/:name" element={<CampoEquipo />} />
                <Route path="/motor/:name" element={<MotorDetalle />} />
                <Route path="/historicos" element={<Historicos />} />
                <Route path="/medidor/:name" element={<MedidorDetalle />} />
                <Route path="/forma-onda" element={<Navigate to="/equipos?tab=medidores" replace />} />
                <Route path="/reportes" element={<Reportes />} />
                <Route path="/alarmas" element={<Alarmas />} />
                <Route path="/diagramas" element={<Unifilar />} />
                <Route path="/diagramas/:id" element={<Unifilar />} />
                <Route path="/ajustes" element={ajustes} />
                <Route path="/unifilar/*" element={<RutaVieja />} />
                <Route path="/config" element={<RutaVieja />} />
                <Route path="/comunicaciones" element={<RutaVieja />} />
              </Routes>
            </div>
            </Suspense>
            </RouteErrorBoundary>
          </main>
          {/* Pie de todas las pantallas: Powered by del cliente · firma HECIAN LC (marca v0.2.0) · versión */}
          <footer className="min-h-7 border-t px-4 py-0.5 flex flex-wrap items-center justify-end gap-x-1.5 text-xs text-muted-foreground bg-card shrink-0">
            {brandFooter && <><span>Powered by <strong className="font-semibold">{brandFooter}</strong></span><span aria-hidden="true">·</span></>}
            <FirmaPie />
            <span aria-hidden="true">·</span>
            <span className="font-mono">{__APP_VERSION__}</span>
          </footer>
        </div>
      </div>
    </div>
  )
}
