/**
 * Alarmas — activas e historial (inicio/fin/duración/reconocimiento) desde InfluxDB.
 *
 * GET /api/alarms?from=&to=&device= devuelve los intervalos que se solapan con
 * el rango (end null = sigue activa). GET /api/alarms/activas: vigentes y
 * normalizadas sin reconocer, se refrescan cada 10 s. Reconocer (ISA-18.2):
 * POST /api/alarms/ack {device,type,start} y POST /api/alarms/ack-todas.
 */

import { MarcoTabla } from '@/components/ui/marco-tabla'
import { useCallback, useEffect, useMemo, useState, useDeferredValue } from 'react'
import { Download, Loader2, RefreshCw } from 'lucide-react'
import { Estado } from '../components/SimboloEstado'
import Segmentado from '../components/Segmentado'
import { prioridadAlarma as prio, type PrioAlarma as Prio } from '@/lib/prioridadAlarma'
import { variante, reconocimiento as reconocimientoCon, tipoLabel, conteoActivas, PRIO_TXT, type Alarm } from '@/lib/alarmas'
import { apiJson } from '@/lib/api'
import { descargarCSV } from '@/lib/csv'
import { Button } from '@/components/ui/button'
import { useDrivesStore, selectDriveList } from '../store/drives'
import { useServerStore } from '../store/server'
import { useConfigStore } from '../store/config'
import { useAlarmasStore, demoAlarmas } from '../store/alarmas'
import VerEnUnifilar from '../components/unifilar/VerEnUnifilar'

const fmtHora = (ms: number) => {
  const d = new Date(ms)
  const hora = d.toLocaleTimeString('es-PY', { hour: '2-digit', minute: '2-digit', hour12: false })
  return dayStr(d) === dayStr(new Date()) ? hora : `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${hora}`
}
const reconocimiento = (a: Alarm) => reconocimientoCon(a, fmtHora)
const clave = (a: Alarm) => `${a.device}|${a.type}|${a.start}`
type Filtro = 'todas' | Prio

const MODE = (import.meta.env.VITE_DATA_MODE as string) || 'mock'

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
const cache: { history: Alarm[]; truncated: boolean } = { history: [], truncated: false }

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
  // Activas: las sondea la franja superior (store/alarmas.ts), la misma lista que cuentan sus contadores
  const recibidas = useAlarmasStore(s => s.activas)
  const active = recibidas ?? SIN_ALARMAS
  const errorActivas = useAlarmasStore(s => s.error)
  const [filtro, setFiltro] = useState<Filtro>('todas')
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
      if (MODE === 'mock') { setHistory(demoAlarmas().filter(a => !device || a.device === device)); setTruncated(false); return }
      const r = await apiJson<{ alarms: Alarm[]; truncated: boolean }>(`/alarms?${q}`)
      setHistory(r.alarms); setTruncated(r.truncated)
      if (!device && from === dayStr(new Date(Date.now() - 7 * 86400000)) && to === dayStr(new Date())) { cache.history = r.alarms; cache.truncated = r.truncated }
    } catch (e) {
      setError((e as Error).message)
    } finally { setLoading(false) }
  }, [from, to, device])

  useEffect(() => { loadHistory() }, [loadHistory])
  // Duraciones: se recalculan cada 10 s, como el sondeo de activas
  useEffect(() => { setNow(Date.now()) }, [active])

  // Reconocer una (a) o todas las pendientes (sin a); el store recarga las activas, acá el historial
  const reconocer = async (a?: Alarm) => {
    setAcking(true); setAckError(null)
    try {
      await useAlarmasStore.getState().reconocer(a)
      await loadHistory()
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

  const conteo = conteoActivas(active)
  const vigentes = active.filter(a => a.end === null).length
  const visibles = filtro === 'todas' ? active : active.filter(a => prio(a.type) === filtro)
  const filtros = [
    { key: 'todas' as const, label: 'Todas', n: vigentes },
    ...(['alta', 'media', 'baja', 'invalido'] as const).map(p => ({
      key: p, n: conteo[p],
      label: <Estado prioridad={p} variante={active.some(a => a.pendiente && a.end === null && prio(a.type) === p) ? 'sin-reconocer' : 'reconocida'} tamano="chico">{PRIO_TXT[p]}</Estado>,
    })),
  ]
  const ctrl = 'hlc-entrada w-auto max-md:min-h-[44px]'
  const th = 'text-left font-medium px-3 py-2 border-b'

  return (
    <div className="flex flex-col gap-2">
      {/* Activas: vigentes y normalizadas sin reconocer, ordenadas por prioridad. Sin reconocer: símbolo relleno y
          fila en negrita con «Reconocer»; «Reconocer todas» es la única acción primaria de la pantalla */}
      <section aria-labelledby="t-act" className="bg-card border">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 border-b">
          <h1 id="t-act" className="text-base font-semibold">Alarmas activas</h1>
          <span className="text-[13px] text-muted-foreground mr-auto">{recibidas ? `${vigentes} activas · ${pendientes} sin reconocer` : '—'}</span>
          <Segmentado etiqueta="Filtrar por prioridad" items={filtros} valor={filtro} onCambio={setFiltro} />
          <Button disabled={!pendientes || acking || replica} title={sinAck} onClick={() => reconocer()} className="max-md:[--alto:44px]">
            Reconocer todas ({pendientes})
          </Button>
        </header>
        {ackError && <div role="alert" className="hlc-error px-3 pt-3 text-sm">No se pudo reconocer: {ackError}</div>}
        {errorActivas && <div role="alert" className="hlc-error px-3 pt-3 text-sm">No se pudieron actualizar las alarmas activas: {errorActivas}. Se muestra la última lista recibida.</div>}
        {visibles.length === 0 ? (
          <div className="px-3 py-4 text-sm text-muted-foreground">{active.length ? 'Sin alarmas de esta prioridad.' : errorActivas ? 'Sin datos de alarmas activas.' : 'Sin alarmas activas.'}</div>
        ) : (<>
          {/* Celular: una tarjeta por alarma (símbolo, equipo y hora; evento; reconocimiento y «Reconocer» de 44 px) */}
          <ul className="md:hidden flex flex-col">
            {visibles.map(a => {
              const p = prio(a.type)
              const v = variante(a)
              return (
                <li key={clave(a)} className={`${v === 'sin-reconocer' ? 'hlc-alarma--sin-reconocer font-semibold ' : ''}flex flex-col gap-2 border-b border-border/60 p-3 last:border-b-0`}>
                  <span className="flex items-center gap-2">
                    {/* Solo el símbolo con el número, como en el canvas: el nombre de la prioridad queda para el lector de pantalla */}
                    <Estado prioridad={p} variante={v} blink={p === 'alta' && v === 'sin-reconocer'}><span className="sr-only">{PRIO_TXT[p]}</span></Estado>
                    <span className="inline-flex min-w-0 items-center gap-1 text-[15px]">{label(a.device)}<VerEnUnifilar equipo={a.device} /></span>
                    <span className="ml-auto whitespace-nowrap font-mono text-xs font-normal tabular-nums text-muted-foreground">{fmtTs(a.start)}</span>
                  </span>
                  <span className="text-sm">{tipoLabel(a.type)} · {a.text}</span>
                  <span className="flex items-center gap-2 text-xs font-normal text-muted-foreground">
                    {/* normalizada: reconocimiento() ya lo dice */}{!a.end && <>{fmtDur(now - a.start)} · </>}{reconocimiento(a)}
                    {a.pendiente && (
                      <Button variant="outline" disabled={acking || replica} title={sinAck} onClick={() => reconocer(a)}
                        aria-label={`Reconocer ${tipoLabel(a.type)} de ${label(a.device)}`} className="ml-auto [--alto:44px]">Reconocer</Button>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
          <MarcoTabla className="hidden md:block">
            <table className="w-full min-w-[1120px] table-fixed border-collapse text-[13px]">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th scope="col" className={`${th} w-[150px]`}>Prioridad</th><th scope="col" className={`${th} w-[15%]`}>Equipo</th><th scope="col" className={`${th} w-[15%]`}>Evento</th>
                  <th scope="col" className={th}>Detalle</th><th scope="col" className={`${th} w-[160px]`}>Desde</th><th scope="col" className={`${th} w-[110px]`}>Duración</th>
                  <th scope="col" className={`${th} w-[190px]`}>Estado</th><th scope="col" className={`${th} w-[120px]`}><span className="sr-only">Acción</span></th>
                </tr>
              </thead>
              <tbody>
                {visibles.map(a => {
                  const p = prio(a.type)
                  const v = variante(a)
                  return (
                    <tr key={clave(a)} className={`${v === 'sin-reconocer' ? 'hlc-alarma--sin-reconocer font-semibold ' : ''}border-b border-border/60`}>
                      <td className="px-3 py-2 whitespace-nowrap"><Estado prioridad={p} variante={v} blink={p === 'alta' && v === 'sin-reconocer'}>{PRIO_TXT[p]}</Estado></td>
                      <td className="px-3 py-2"><span className="inline-flex items-center gap-1">{label(a.device)}<VerEnUnifilar equipo={a.device} /></span></td>
                      <td className="px-3 py-2">{tipoLabel(a.type)}</td>
                      <td className="px-3 py-2">{a.text}</td>
                      <td className="px-3 py-2 font-mono tabular-nums whitespace-nowrap text-muted-foreground">{fmtTs(a.start)}</td>
                      <td className="px-3 py-2 font-mono tabular-nums whitespace-nowrap">{a.end ? <span className="text-muted-foreground">Normalizada</span> : fmtDur(now - a.start)}</td>
                      <td className="px-3 py-2">{reconocimiento(a)}</td>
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
          </MarcoTabla>
        </>)}
      </section>

      <section aria-labelledby="t-hist" className="bg-card border">
        <header className="flex items-center gap-2 flex-wrap px-3 py-2 border-b">
          <h2 id="t-hist" className="text-base font-semibold mr-auto">Historial</h2>
          <label className="flex items-center gap-1.5 text-[13px] text-muted-foreground">Desde
            <input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} className={ctrl} />
          </label>
          <label className="flex items-center gap-1.5 text-[13px] text-muted-foreground">Hasta
            <input type="date" value={to} min={from} max={today} onChange={e => setTo(e.target.value)} className={ctrl} />
          </label>
          <select value={device} onChange={e => setDevice(e.target.value)} className="hlc-desplegable w-auto max-md:min-h-[44px]" aria-label="Equipo">
            <option value="">Todos los equipos</option>
            {equipos.map(d => <option key={d.name} value={d.name}>{d.label}</option>)}
          </select>
          <button onClick={loadHistory} title="Actualizar" aria-label="Actualizar" className={`${ctrl} inline-flex items-center hover:bg-accent`}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          </button>
          <Button variant="outline" onClick={exportCsv} disabled={!history.length} className="max-md:[--alto:44px]">
            <Download className="h-3.5 w-3.5" />Exportar CSV
          </Button>
        </header>

        {error && <div role="alert" className="hlc-error px-3 pt-3 text-sm">Error al cargar el historial: {error}</div>}
        {truncated && <div className="px-3 pt-3 text-xs text-muted-foreground">Se muestran las 5000 más recientes; acotá el rango para ver el resto.</div>}

        {!error && !loading && history === historyNuevo && history.length === 0 ? (
          <div className="px-3 py-4 text-sm text-muted-foreground">Sin alarmas en el rango.</div>
        ) : (
          <MarcoTabla>
            <table className="w-full min-w-[1240px] table-fixed border-collapse text-[13px]">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th scope="col" className={`${th} w-[150px]`}>Prioridad</th><th scope="col" className={`${th} w-[150px]`}>Inicio</th><th scope="col" className={`${th} w-[150px]`}>Fin</th><th scope="col" className={`${th} w-[110px]`}>Duración</th>
                  <th scope="col" className={`${th} w-[14%]`}>Equipo</th><th scope="col" className={`${th} w-[14%]`}>Evento</th><th scope="col" className={th}>Detalle</th>
                  <th scope="col" className={`${th} w-[220px]`}>Reconocimiento</th>
                </tr>
              </thead>
              <tbody>
                {history.map(a => {
                  const p = prio(a.type)
                  return (
                    <tr key={clave(a)} className="border-b border-border/60 hover:bg-accent/40">
                      <td className="px-3 py-1.5 whitespace-nowrap"><Estado prioridad={p} variante={variante(a)} tamano="chico">{PRIO_TXT[p]}</Estado></td>
                      <td className="px-3 py-1.5 font-mono tabular-nums whitespace-nowrap text-muted-foreground">{fmtTs(a.start)}</td>
                      <td className="px-3 py-1.5 font-mono tabular-nums whitespace-nowrap">{a.end ? <span className="text-muted-foreground">{fmtTs(a.end)}</span> : <span className="font-semibold">Activa</span>}</td>
                      <td className="px-3 py-1.5 font-mono tabular-nums whitespace-nowrap">{fmtDur((a.end ?? now) - a.start)}</td>
                      <td className="px-3 py-1.5"><span className="inline-flex items-center gap-1">{label(a.device)}<VerEnUnifilar equipo={a.device} /></span></td>
                      <td className="px-3 py-1.5">{tipoLabel(a.type)}</td>
                      <td className="px-3 py-1.5">{a.text}</td>
                      <td className="px-3 py-1.5 text-muted-foreground">{reconocimiento(a)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </MarcoTabla>
        )}
      </section>
    </div>
  )
}
