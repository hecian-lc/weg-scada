import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { ChevronDown, HelpCircle, Info, Moon, Sun, LogOut, HardDrive } from 'lucide-react'
import { useAuthStore, isAdminRole, ROLE_LABEL } from '../store/auth'
import { useDrivesStore, computeStats } from '../store/drives'
import { useTheme } from '../lib/theme'
import { useNow } from '../lib/useNow'

// Menú de usuario de la franja superior (rediseño 2026-12): reemplaza los botones sueltos de ayuda, acerca de,
// tema y salir. Menú propio (no hay popover de Radix instalado): flechas, Inicio/Fin, Esc y el foco vuelve al botón.
export default function MenuUsuario({ onAyuda, onAcercaDe, backupErr }: {
  onAyuda: () => void; onAcercaDe: () => void; backupErr: boolean
}) {
  const user = useAuthStore(s => s.user)
  const role = useAuthStore(s => s.role)
  const logout = useAuthStore(s => s.logout)
  const { theme, toggle } = useTheme()
  const navigate = useNavigate()
  const [abierto, setAbierto] = useState(false)
  const boton = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const rol = ROLE_LABEL[role] || 'Operador'
  const inicial = (user || '?').charAt(0).toUpperCase()

  const items = () => [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
  const cerrar = (volverAlBoton = true) => { setAbierto(false); if (volverAlBoton) boton.current?.focus() }

  // Al abrir, el foco va al primer ítem; un clic afuera lo cierra
  useEffect(() => {
    if (!abierto) return
    items()[0]?.focus()
    const fuera = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node) && !boton.current?.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('pointerdown', fuera)
    return () => document.removeEventListener('pointerdown', fuera)
  }, [abierto])

  const teclaMenu = (e: KeyboardEvent) => {
    const lista = items()
    const i = lista.indexOf(document.activeElement as HTMLElement)
    const ir = (j: number) => { e.preventDefault(); lista[(j + lista.length) % lista.length]?.focus() }
    if (e.key === 'ArrowDown') ir(i + 1)
    else if (e.key === 'ArrowUp') ir(i - 1)
    else if (e.key === 'Home') ir(0)
    else if (e.key === 'End') ir(lista.length - 1)
    else if (e.key === 'Escape') { e.preventDefault(); cerrar() }
    else if (e.key === 'Tab') cerrar(false)
  }
  const elegir = (f: () => void) => () => { cerrar(); f() }

  return (
    <div className="relative">
      <button ref={boton} type="button" aria-haspopup="menu" aria-expanded={abierto} aria-controls={abierto ? 'menu-usuario' : undefined}
        aria-label={`Menú de usuario: ${user}, ${rol}${backupErr ? '. Backup con error' : ''}`}
        onClick={() => setAbierto(a => !a)}
        onKeyDown={e => { if (e.key === 'ArrowDown' && !abierto) { e.preventDefault(); setAbierto(true) } }}
        data-tour="menu"
        className="flex h-10 items-center gap-2.5 rounded-sm border border-border bg-card pl-[5px] pr-3 text-foreground max-sm:h-11 max-sm:w-11 max-sm:justify-center max-sm:border-0 max-sm:bg-transparent max-sm:p-0">
        <span className="relative grid h-[30px] w-[30px] place-items-center rounded-sm bg-muted text-[13px] font-semibold">
          {inicial}
          {backupErr && <span aria-hidden className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-card bg-foreground" />}
        </span>
        <span className="hidden text-left text-[13px] leading-tight sm:block">
          {user}<small className="block text-xs text-muted-foreground">{rol}</small>
        </span>
        <ChevronDown aria-hidden className="hidden h-3 w-3 text-muted-foreground sm:block" strokeWidth={2.5} />
      </button>

      {abierto && (
        <div ref={menu} id="menu-usuario" role="menu" aria-label="Menú de usuario" onKeyDown={teclaMenu}
          className="hlc-menu absolute right-0 top-[calc(100%+6px)] z-30 w-60">
          <div className="hlc-menu__rotulo border-b border-border pb-2.5 mb-1.5 text-[13px]">
            {user}<small className="block text-xs text-muted-foreground">{rol}{isAdminRole(role) ? '' : ' · solo lectura'}</small>
          </div>
          <PlantaCelular />
          {backupErr && (
            <button type="button" role="menuitem" className="hlc-menu__item font-semibold" onClick={elegir(() => navigate('/ajustes?tab=backups'))}>
              <HardDrive aria-hidden />Backup con error
            </button>
          )}
          <button type="button" role="menuitem" className="hlc-menu__item" onClick={elegir(onAyuda)}>
            <HelpCircle aria-hidden />Ayuda y tutorial
          </button>
          <button type="button" role="menuitem" className="hlc-menu__item" onClick={elegir(onAcercaDe)}>
            <Info aria-hidden />Acerca de
          </button>
          <button type="button" role="menuitem" className="hlc-menu__item" onClick={elegir(toggle)}>
            {theme === 'dark' ? <><Sun aria-hidden />Pasar a tema claro</> : <><Moon aria-hidden />Pasar a tema oscuro</>}
          </button>
          <hr className="hlc-menu__div" />
          <button type="button" role="menuitem" className="hlc-menu__item" onClick={elegir(logout)}>
            <LogOut aria-hidden />Cerrar sesión
          </button>
        </div>
      )}
    </div>
  )
}

// En el celular la franja no tiene lugar para la hora: va en el menú, con los equipos en línea.
// Solo se monta con el menú abierto, así los mensajes MQTT no lo re-renderizan cerrado.
function PlantaCelular() {
  const drives = useDrivesStore(s => s.drives)
  const meters = useDrivesStore(s => s.meters)
  const listo = useDrivesStore(s => s.listo)
  const s = useMemo(() => computeStats(drives), [drives])
  const metersOn = useMemo(() => [...meters.values()].filter(m => m.online).length, [meters])
  const hora = new Date(useNow(1000)).toLocaleTimeString('es-AR', { hour12: false })
  return (
    <div className="hlc-menu__rotulo border-b border-border pb-2.5 mb-1.5 text-[13px] sm:hidden">
      <span className="font-mono font-semibold">{hora}</span>
      <small className="block text-xs text-muted-foreground">
        {listo ? `${s.online + metersOn} de ${s.total + meters.size} equipos en línea` : 'Equipos en línea: —'}
      </small>
    </div>
  )
}
