import { useState, useRef, useEffect } from 'react'
import { useAuthStore } from '../store/auth'
import { useBrandingStore } from '../store/branding'
import { FirmaPie } from '../components/FirmaHecian'
import { Loader2 } from 'lucide-react'

// Ingreso (canvas Login): imagen de fondo según el tema, tarjeta de vidrio, campos de 48 px e «Ingresar» como única
// primaria. El error va sin rojo (.hlc-error: borde de 2 px en los campos e ícono «!»).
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
    <div className="relative isolate flex min-h-dvh w-full flex-col overflow-hidden bg-background">
      <div aria-hidden="true" className="login-fondo" />
      <header className="flex items-center gap-4 px-4 pt-4 md:px-10 md:pt-8">
        <span className="flex h-11 shrink-0 items-center rounded-[3px] border bg-white px-3 md:h-13">
          <img src={logoUrl} alt="" className="block h-7 w-auto max-w-[200px] object-contain md:h-[34px]" />
        </span>
        <span className="min-w-0 wrap-break-word font-mono text-[13px] font-medium tracking-wider text-muted-foreground md:text-[15px]">WEG SCADA · {name}</span>
      </header>
      <main className="flex flex-1 items-center justify-center p-4 md:justify-start md:px-[min(120px,8vw)]">
        <form onSubmit={handleSubmit} className="login-vidrio flex w-full max-w-[442px] flex-col gap-4 p-6 md:p-10">
          <div className="mb-2 flex flex-col gap-2">
            <h1 className="font-titulo text-[40px] font-semibold leading-none">Hola de nuevo</h1>
            <p className="text-[15px] text-muted-foreground">{subtitle || 'Ingresá con tu usuario de la planta.'}</p>
          </div>
          {import.meta.env.VITE_DEMO === '1' && (
            <p className="hlc-aviso hlc-aviso--destacado">Demo con datos de prueba: entrá con cualquier usuario y contraseña.</p>
          )}

          {error && <p id="login-error" role="alert" className="hlc-error rounded-[3px] border-2 border-foreground px-3 py-2.5 text-[13px]">{error}</p>}

          <div className="hlc-campo hlc-campo--tactil">
            <label htmlFor="username">Usuario o correo</label>
            <input id="username" ref={userRef} value={user} autoComplete="username" className="hlc-entrada min-h-12" {...invalido}
              onChange={e => { setUser(e.target.value); setError('') }} />
          </div>

          <div className="hlc-campo hlc-campo--tactil">
            <label htmlFor="password">Contraseña</label>
            <div className="relative">
              <input id="password" type={showPass ? 'text' : 'password'} value={pass} autoComplete="current-password" className="hlc-entrada min-h-12 pr-24" {...invalido}
                onChange={e => { setPass(e.target.value); setError('') }} />
              <button type="button" onClick={() => setShowPass(v => !v)} aria-label={showPass ? 'Ocultar la contraseña' : 'Mostrar la contraseña'}
                className="hlc-btn hlc-btn--terciario absolute right-0.5 top-0.5 text-[13px] [--alto:44px]">{showPass ? 'Ocultar' : 'Mostrar'}</button>
            </div>
          </div>

          <button type="submit" disabled={!user || !pass || loading} className="hlc-btn hlc-btn--primario mt-1 w-full gap-2 [--alto:48px]">
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Ingresando…</> : 'Ingresar'}
          </button>
        </form>
      </main>

      {/* Pie: Powered by del cliente · firma HECIAN LC · versión (igual que el pie de la app) */}
      <footer className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-xs text-muted-foreground max-lg:bg-background/85 md:px-10">
        {footer && <span>Powered by <strong className="font-semibold text-foreground">{footer}</strong></span>}
        <FirmaPie className="md:ml-auto" />
        <span className="font-mono">{__APP_VERSION__}</span>
      </footer>
    </div>
  )
}
