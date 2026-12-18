import { useState, useRef, useEffect } from 'react'
import { useAuthStore } from '../store/auth'
import { useBrandingStore } from '../store/branding'
import { FirmaPie } from '../components/FirmaHecian'
import { Loader2 } from 'lucide-react'

// Ingreso: tarjeta centrada con el logo del cliente y la planta, campos de 44 px e «Ingresar» como única primaria.
// El error va sin rojo (.hlc-error: borde de 2 px en los campos e ícono «!»).
export default function Login() {
  const login = useAuthStore(s => s.login)
  const { name, subtitle, logoUrl, footer } = useBrandingStore()
  const [user, setUser] = useState('')
  const [pass, setPass] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const userRef = useRef<HTMLInputElement>(null)

  useEffect(() => { userRef.current?.focus() }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (loading) return
    setLoading(true)
    setError('')
    const res = await login(user, pass)
    setLoading(false)
    if (!res.ok) {
      setError(res.error || 'No se pudo iniciar sesión')
      setPass('')
    }
  }

  const invalido = error ? { 'aria-invalid': true, 'aria-describedby': 'login-error' } : {}

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <main className="flex flex-1 items-center justify-center p-4">
        <form onSubmit={handleSubmit} className="hlc-panel flex w-full max-w-[400px] flex-col gap-4 p-6 sm:p-8">
          <span className="self-start rounded-[3px] border bg-white px-3 py-2">
            <img src={logoUrl} alt={name} className="block h-10 w-auto max-w-[260px] object-contain" />
          </span>
          <div className="flex flex-col gap-1">
            <h1 className="font-titulo text-2xl font-semibold leading-tight wrap-break-word">{name}</h1>
            <p className="text-sm text-muted-foreground">{subtitle || 'Ingresá con tu usuario de la planta.'}</p>
          </div>
          {import.meta.env.VITE_DEMO === '1' && (
            <p className="hlc-aviso hlc-aviso--destacado">Demo con datos de prueba: entrá con cualquier usuario y contraseña.</p>
          )}

          {error && <p id="login-error" role="alert" className="hlc-error text-sm">{error}</p>}

          <div className="hlc-campo hlc-campo--tactil">
            <label htmlFor="username">Usuario o correo</label>
            <input id="username" ref={userRef} value={user} autoComplete="username" className="hlc-entrada" {...invalido}
              onChange={e => { setUser(e.target.value); setError('') }} />
          </div>

          <div className="hlc-campo hlc-campo--tactil">
            <label htmlFor="password">Contraseña</label>
            <div className="flex gap-2">
              <input id="password" type={showPass ? 'text' : 'password'} value={pass} autoComplete="current-password" className="hlc-entrada" {...invalido}
                onChange={e => { setPass(e.target.value); setError('') }} />
              <button type="button" onClick={() => setShowPass(v => !v)} aria-pressed={showPass}
                className="hlc-btn hlc-btn--secundario shrink-0 [--alto:44px]">{showPass ? 'Ocultar' : 'Mostrar'}</button>
            </div>
          </div>

          <button type="submit" disabled={!user || !pass || loading} className="hlc-btn hlc-btn--primario w-full gap-2 [--alto:44px]">
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Ingresando…</> : 'Ingresar'}
          </button>
        </form>
      </main>

      {/* Pie: Powered by del cliente · firma HECIAN LC · versión (igual que el pie de la app) */}
      <footer className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 px-4 py-3 text-xs text-muted-foreground">
        {footer && <><span>Powered by <strong className="font-semibold">{footer}</strong></span><span aria-hidden="true">·</span></>}
        <FirmaPie />
        <span aria-hidden="true">·</span>
        <span className="font-mono">{__APP_VERSION__}</span>
      </footer>
    </div>
  )
}
