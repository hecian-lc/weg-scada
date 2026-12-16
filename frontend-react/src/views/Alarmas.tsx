/**
 * Alarmas — activas e historial (inicio/fin/duración/reconocimiento) desde InfluxDB.
 *
 * GET /api/alarms?from=&to=&device= devuelve los intervalos que se solapan con
 * el rango (end null = sigue activa). GET /api/alarms/activas: vigentes y
 * normalizadas sin reconocer, se refrescan cada 10 s. Reconocer (ISA-18.2):
 * POST /api/alarms/ack {device,type,start} y POST /api/alarms/ack-todas.
 */

import { useCallback, useEffect, useMemo, useState, useDeferredValue } from 'react'
import { Download, Loader2, RefreshCw } from 'lucide-react'
import { Estado } from '../components/SimboloEstado'
import { prioridadAlarma, ORDEN_PRIO, type PrioAlarma } from '@/lib/prioridadAlarma'
import { apiJson } from '@/lib/api'
import { descargarCSV } from '@/lib/csv'
import { Button } from '@/components/ui/button'
import { useDrivesStore, selectDriveList } from '../store/drives'
import { useServerStore } from '../store/server'
import { useConfigStore } from '../store/config'
import VerEnUnifilar from '../components/unifilar/VerEnUnifilar'

interface Ack { user: string; ts: number }
// pendiente: pide reconocimiento y nadie lo dio (sin comunicación nunca lo pide)
interface Alarm { device: string; type: string; text: string; start: number; end: number | null; ack?: Ack | null; pendiente?: boolean }
type Variante = 'sin-reconocer' | 'reconocida' | 'normalizada'

const TYPE_LABEL: Record<string, string> = {
  FALLA: 'Falla',
  DISPARO: 'Disparo',
  BLOQUEO: 'Bloqueado',
  ALARMA_EQUIPO: 'Alarma del equipo',
  CORRIENTE_ALTA: 'Corriente alta',
  TEMP_ALTA: 'Temperatura alta',
  ERRORES_COMM: 'Errores de comunicación',
  SIN_COMUNICACION: 'Sin comunicación',
}
// ALARMA_<n>: punto de alarma de reconectador/regulador
const tipoLabel = (t: string) => TYPE_LABEL[t] || (t.startsWith('ALARMA_') ? 'Alarma del equipo' : t)
// Símbolos de estado unificados HECIAN LC (lib/prioridadAlarma.ts, igual que la barra superior)
type Prio = PrioAlarma
const prio = prioridadAlarma
const ORDEN = ORDEN_PRIO
const PRIO_TXT: Record<Prio, string> = { alta: 'ALTA', media: 'MEDIA', baja: 'BAJA', invalido: 'SIN COM.' }
// Filete de color a la izquierda de la fila activa
const PRIO_COLOR: Record<Prio, string> = { alta: 'var(--p1)', media: 'var(--p2)', baja: 'var(--p3)', invalido: 'var(--st-com)' }

// relleno = activa sin reconocer, contorno = reconocida (o ya no lo pide), punteado = normalizada sin reconocer
const variante = (a: Alarm): Variante => !a.pendiente ? 'reconocida' : a.end === null ? 'sin-reconocer' : 'normalizada'
const ESTADO_TXT: Record<Variante, string> = { 'sin-reconocer': 'Sin reconocer', reconocida: 'Reconocida', normalizada: 'Normalizada sin reconocer' }
const fmtHora = (ms: number) => {
  const d = new Date(ms)
  const hora = d.toLocaleTimeString('es-PY', { hour: '2-digit', minute: '2-digit', hour12: false })
  return dayStr(d) === dayStr(new Date()) ? hora : `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${hora}`
}
// Columna «Reconocimiento» del historial
const reconocimiento = (a: Alarm) =>
  a.ack ? `Reconocida por ${a.ack.user}, ${fmtHora(a.ack.ts)}` : a.pendiente ? ESTADO_TXT[variante(a)] : '—'
const clave = (a: Alarm) => `${a.device}|${a.type}|${a.start}`

const MODE = (import.meta.env.VITE_DATA_MODE as string) || 'mock'
// Demo sin backend: unas alarmas de muestra para ver la pantalla
const demo = (): Alarm[] => {
  const t = Date.now(), m = 60_000
  return demoAcks([
    { device: 'SAER 3', type: 'FALLA', text: 'Falla F070 — sobrecorriente', start: t - 4 * m, end: null, ack: null, pendiente: true },
    { device: 'SAER 8', type: 'SIN_COMUNICACION', text: 'Sin respuesta Modbus', start: t - 38 * m, end: null, ack: null, pendiente: false },
    { device: 'SAER 2', type: 'TEMP_ALTA', text: 'Temperatura 71 °C', start: t - 12 * m, end: null, ack: null, pendiente: true },
    { device: 'SAER 5', type: 'FALLA', text: 'Falla F033 — subtensión', start: t - 3 * 60 * m, end: t - 3 * 60 * m + 214_000, ack: null, pendiente: true },
    { device: 'SAER 1', type: 'CORRIENTE_ALTA', text: 'Corriente 612 A', start: t - 26 * 60 * m, end: t - 25 * 60 * m, ack: { user: 'demo', ts: t - 26 * 60 * m + 2 * m }, pendiente: false },
    { device: 'Reco Sitio Sur', type: 'DISPARO', text: 'Disparo por sobrecorriente fase B', start: t - 50 * 60 * m, end: t - 49 * 60 * m, ack: { user: 'admin', ts: t - 50 * 60 * m + m }, pendiente: false },
  ])
}
// Demo: los reconocimientos viven en memoria (por device|type, el inicio de la muestra se mueve con el reloj)
const demoAck = new Map<string, Ack>()
const demoAcks = (as: Alarm[]) => as.map(a => {
  const ack = demoAck.get(`${a.device}|${a.type}`)
  return ack && a.pendiente ? { ...a, ack, pendiente: false } : a
})

const pad = (n: number) => String(n).padStart(2, '0')
const dayStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const fmtTs = (ms: number) => new Date(ms).toLocaleString('es-PY', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })

function fmtDur(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60
  if (d) return `${d} d ${h} h`
  if (h) return `${h} h ${m} min`
  if (m) return `${m} min ${s % 60} s`
  return `${s} s`
}

const SIN_ALARMAS: Alarm[] = []
// Última respuesta (filtro por defecto: 7 días, todos los equipos), vive mientras la pestaña esté abierta
const cache: { history: Alarm[]; truncated: boolean; active: Alarm[] } = { history: [], truncated: false, active: [] }

export default function Alarmas() {
  const drives = useDrivesStore(s => s.drives)
  const driveList = useMemo(() => selectDriveList(drives), [drives])
  const cfg = useConfigStore(s => s.config)
  const equipos = useMemo(() => [
    ...driveList.map(d => ({ name: d.name, label: d.displayName || d.name })),
    ...[...(cfg?.reconectadores || []), ...(cfg?.reguladores || []), ...(cfg?.generadores || [])].map(c => ({ name: c.name, label: c.name })),
  ], [driveList, cfg])
  const label = useCallback((name: string) => drives.get(name)?.displayName || name, [drives])

  const today = dayStr(new Date())
  const [from, setFrom] = useState(dayStr(new Date(Date.now() - 7 * 86400000)))
  const [to, setTo] = useState(today)
  const [device, setDevice] = useState('')
  // Al volver a la vista se muestra lo último que se tenía mientras se actualiza (sin parpadeo a vacío)
  const [historyNuevo, setHistory] = useState<Alarm[]>(() => cache.history)
  // la tabla del historial (puede ser larga) se dibuja en segundo plano: la vista aparece al instante
  const history = useDeferredValue(historyNuevo, SIN_ALARMAS)
  const [truncated, setTruncated] = useState(() => cache.truncated)
  const [active, setActive] = useState<Alarm[]>(() => cache.active)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(Date.now())
  const replica = useServerStore(s => s.replica)
  const [acking, setAcking] = useState(false)
  const [ackError, setAckError] = useState<string | null>(null)

  const loadHistory = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const q = new URLSearchParams({
        from: String(new Date(`${from}T00:00:00`).getTime()),
        to: String(new Date(`${to}T23:59:59.999`).getTime()),
      })
      if (device) q.set('device', device)
      if (MODE === 'mock') { setHistory(demo().filter(a => !device || a.device === device)); setTruncated(false); return }
      const r = await apiJson<{ alarms: Alarm[]; truncated: boolean }>(`/alarms?${q}`)
      setHistory(r.alarms); setTruncated(r.truncated)
      if (!device && from === dayStr(new Date(Date.now() - 7 * 86400000)) && to === dayStr(new Date())) { cache.history = r.alarms; cache.truncated = r.truncated }
    } catch (e) {
      setError((e as Error).message)
    } finally { setLoading(false) }
  }, [from, to, device])

  const loadActive = useCallback(async () => {
    try {
      const r = MODE === 'mock' ? { alarms: demo() } : await apiJson<{ alarms: Alarm[] }>('/alarms/activas')
      cache.active = r.alarms.filter(a => a.end === null || a.pendiente).sort((a, b) => ORDEN[prio(a.type)] - ORDEN[prio(b.type)] || b.start - a.start)
      setActive(cache.active); setNow(Date.now())
    } catch { /* el error ya se muestra con el historial */ }
  }, [])

  useEffect(() => { loadHistory() }, [loadHistory])
  useEffect(() => {
    loadActive()
    const id = setInterval(loadActive, 10000)
    return () => clearInterval(id)
  }, [loadActive])

  // Reconocer una (a) o todas las pendientes (sin a); después se recargan activas e historial
  const reconocer = async (a?: Alarm) => {
    setAcking(true); setAckError(null)
    try {
      if (MODE === 'mock') {
        for (const x of a ? [a] : demo().filter(x => x.pendiente)) demoAck.set(`${x.device}|${x.type}`, { user: 'demo', ts: Date.now() })
      } else if (a) {
        await apiJson('/alarms/ack', { method: 'POST', body: JSON.stringify({ device: a.device, type: a.type, start: a.start }) })
      } else {
        await apiJson('/alarms/ack-todas', { method: 'POST' })
      }
      await Promise.all([loadActive(), loadHistory()])
    } catch (e) {
      setAckError((e as Error).message)
    } finally { setAcking(false) }
  }
  const pendientes = active.filter(a => a.pendiente).length
  const sinAck = replica ? 'Servidor réplica: las alarmas se reconocen en planta' : undefined

  const exportCsv = () => descargarCSV(`alarmas_${from}_${to}.csv`,
    ['Inicio', 'Fin', 'Duración', 'Equipo', 'Tipo', 'Detalle', 'Reconocimiento'],
    history.map(a => [
      fmtTs(a.start), a.end ? fmtTs(a.end) : 'Activa', fmtDur((a.end ?? now) - a.start),
      label(a.device), tipoLabel(a.type), a.text, reconocimiento(a),
    ]))

  const cuenta = (p: Prio) => active.filter(a => a.end === null && prio(a.type) === p).length
  const sinReconocer = (p: Prio) => active.some(a => a.end === null && a.pendiente && prio(a.type) === p)
  const ctrl = 'hlc-entrada w-auto max-md:min-h-[44px]'
  const th = 'text-left font-medium px-3 py-2 border-b'

  return (
    <div className="flex flex-col gap-2">
      {/* Activas: vigentes y normalizadas sin reconocer, ordenadas por prioridad; símbolo + texto, y el filete de
          color a la izquierda es la prioridad. Sin reconocer: símbolo relleno y fila en negrita */}
      <section aria-labelledby="t-act" className="bg-card border">
        <header className="flex items-center gap-2 px-3 py-2 border-b">
          <h1 id="t-act" className="text-xs font-bold tracking-widest mr-auto">ALARMAS ACTIVAS</h1>
          {(['alta', 'media', 'baja', 'invalido'] as const).map(p => {
            const n = cuenta(p)
            return (
              <span key={p} title={`${PRIO_TXT[p]}: ${n}`} className={`px-1.5 py-0.5 border border-border text-[11px] font-bold tracking-wider whitespace-nowrap ${n > 0 ? 'text-foreground' : 'text-muted-foreground opacity-60'}`}>
                <Estado prioridad={p} variante={sinReconocer(p) ? 'sin-reconocer' : 'reconocida'} blink={sinReconocer(p) && p === 'alta'}>{PRIO_TXT[p]} {n}</Estado>
              </span>
            )
          })}
          <Button variant="outline" disabled={!pendientes || acking || replica} title={sinAck} onClick={() => reconocer()} className="max-md:[--alto:44px]">
            Reconocer todas ({pendientes})
          </Button>
        </header>
        {ackError && <div role="alert" className="hlc-error px-3 pt-3 text-sm">No se pudo reconocer: {ackError}</div>}
        {active.length === 0 ? (
          <div className="px-3 py-4 text-sm text-muted-foreground">Sin alarmas activas.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] table-fixed border-collapse text-[13px]">
              <thead>
                <tr className="text-[11px] tracking-wider text-muted-foreground">
                  <th scope="col" className={`${th} w-[100px]`}>PRIORIDAD</th><th scope="col" className={`${th} w-[17%]`}>EQUIPO</th><th scope="col" className={`${th} w-[18%]`}>EVENTO</th>
                  <th scope="col" className={th}>DETALLE</th><th scope="col" className={`${th} w-[170px]`}>DESDE</th><th scope="col" className={`${th} w-[120px]`}>DURACIÓN</th>
                  <th scope="col" className={`${th} w-[190px]`}>ESTADO</th><th scope="col" className={`${th} w-[120px]`}><span className="sr-only">Acción</span></th>
                </tr>
              </thead>
              <tbody>
                {active.map(a => {
                  const p = prio(a.type)
                  const v = variante(a)
                  return (
                    <tr key={clave(a)} className={`${v === 'sin-reconocer' ? 'hlc-alarma--sin-reconocer ' : ''}border-b border-border/60`} style={{ boxShadow: `inset 4px 0 0 ${PRIO_COLOR[p]}` }}>
                      <td className="px-3 py-2 text-[11px] tracking-wider whitespace-nowrap"><Estado prioridad={p} variante={v} blink={p === 'alta' && v === 'sin-reconocer'}>{PRIO_TXT[p]}</Estado></td>
                      <td className="px-3 py-2 font-semibold"><span className="inline-flex items-center gap-1">{label(a.device)}<VerEnUnifilar equipo={a.device} /></span></td>
                      <td className="px-3 py-2 font-semibold tracking-wide uppercase">{tipoLabel(a.type)}</td>
                      <td className="px-3 py-2">{a.text}</td>
                      <td className="px-3 py-2 font-mono tabular-nums whitespace-nowrap text-muted-foreground">{fmtTs(a.start)}</td>
                      <td className="px-3 py-2 font-mono tabular-nums whitespace-nowrap">{a.end ? <span className="text-muted-foreground">Normalizada</span> : fmtDur(now - a.start)}</td>
                      <td className="px-3 py-2">{a.ack ? <span title={reconocimiento(a)}>Reconocida</span> : a.pendiente ? ESTADO_TXT[v] : '—'}</td>
                      <td className="px-3 py-1.5 text-right">
                        {a.pendiente && (
                          <Button variant="outline" size="sm" disabled={acking || replica} title={sinAck} onClick={() => reconocer(a)}
                            aria-label={`Reconocer ${tipoLabel(a.type)} de ${label(a.device)}`} className="max-md:[--alto:44px]">Reconocer</Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="t-hist" className="bg-card border">
        <header className="flex items-center gap-2 flex-wrap px-3 py-2 border-b">
          <h2 id="t-hist" className="text-xs font-bold tracking-widest mr-auto">HISTORIAL</h2>
          <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">DESDE
            <input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} className={ctrl} />
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">HASTA
            <input type="date" value={to} min={from} max={today} onChange={e => setTo(e.target.value)} className={ctrl} />
          </label>
          <select value={device} onChange={e => setDevice(e.target.value)} className="hlc-desplegable w-auto max-md:min-h-[44px]" aria-label="Equipo">
            <option value="">Todos los equipos</option>
            {equipos.map(d => <option key={d.name} value={d.name}>{d.label}</option>)}
          </select>
          <button onClick={loadHistory} title="Actualizar" aria-label="Actualizar" className={`${ctrl} inline-flex items-center hover:bg-accent`}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          </button>
          <button onClick={exportCsv} disabled={!history.length} className={`${ctrl} inline-flex items-center gap-1 font-semibold tracking-wider hover:bg-accent disabled:opacity-50`}>
            <Download className="h-3.5 w-3.5" />CSV
          </button>
        </header>

        {error && <div role="alert" className="hlc-error px-3 pt-3 text-sm">Error al cargar el historial: {error}</div>}
        {truncated && <div className="px-3 pt-3 text-xs text-muted-foreground">Se muestran las 5000 más recientes; acotá el rango para ver el resto.</div>}

        {!error && !loading && history === historyNuevo && history.length === 0 ? (
          <div className="px-3 py-4 text-sm text-muted-foreground">Sin alarmas en el rango.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] table-fixed border-collapse text-[13px]">
              <thead>
                <tr className="text-[11px] tracking-wider text-muted-foreground">
                  <th scope="col" className={`${th} w-[100px]`}>PRIORIDAD</th><th scope="col" className={`${th} w-[160px]`}>INICIO</th><th scope="col" className={`${th} w-[160px]`}>FIN</th><th scope="col" className={`${th} w-[110px]`}>DURACIÓN</th>
                  <th scope="col" className={`${th} w-[15%]`}>EQUIPO</th><th scope="col" className={`${th} w-[16%]`}>EVENTO</th><th scope="col" className={th}>DETALLE</th>
                  <th scope="col" className={`${th} w-[220px]`}>RECONOCIMIENTO</th>
                </tr>
              </thead>
              <tbody>
                {history.map(a => {
                  const p = prio(a.type)
                  return (
                    <tr key={clave(a)} className="border-b border-border/60 hover:bg-accent/40">
                      <td className="px-3 py-1.5 text-[11px] font-bold tracking-wider whitespace-nowrap"><Estado prioridad={p} variante={variante(a)} tamano="chico">{PRIO_TXT[p]}</Estado></td>
                      <td className="px-3 py-1.5 font-mono tabular-nums whitespace-nowrap text-muted-foreground">{fmtTs(a.start)}</td>
                      <td className="px-3 py-1.5 font-mono tabular-nums whitespace-nowrap">{a.end ? <span className="text-muted-foreground">{fmtTs(a.end)}</span> : <span className="font-bold">ACTIVA</span>}</td>
                      <td className="px-3 py-1.5 font-mono tabular-nums whitespace-nowrap">{fmtDur((a.end ?? now) - a.start)}</td>
                      <td className="px-3 py-1.5 font-semibold"><span className="inline-flex items-center gap-1">{label(a.device)}<VerEnUnifilar equipo={a.device} /></span></td>
                      <td className="px-3 py-1.5 uppercase tracking-wide text-[12px]">{tipoLabel(a.type)}</td>
                      <td className="px-3 py-1.5">{a.text}</td>
                      <td className="px-3 py-1.5 text-muted-foreground">{reconocimiento(a)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
