import { useMemo } from 'react'
import type { Drive } from '../../types'
import { useConfigStore } from '../../store/config'
import MotorStrip from '../MotorStrip'
import { useTarjetas } from '@/lib/useTarjetas'
import { agruparPorSitio } from '@/lib/sitios'
import { resumenBombas } from '@/lib/chico'
import { useNow } from '@/lib/useNow'
import Chico, { Parte } from './Chico'
import { Encabezado, useDatosDashboard, type GadgetProps } from './GadgetMarco'

// Línea de bombeo agrupada por sitio; `sitios` null = todos
export default function Bombas({ opciones, chico }: GadgetProps<{ sitios: string[] | null }>) {
  const { driveList } = useDatosDashboard()
  const config = useConfigStore(s => s.config)
  const { sitios } = opciones
  const grupos = useMemo(() => agruparPorSitio(driveList, config?.devices ?? []).filter(g => !sitios || (g.sitio !== null && sitios.includes(g.sitio))),
    [driveList, config?.devices, sitios])
  const { marcha, total, nota } = resumenBombas(grupos.flatMap(g => g.items), useNow())
  if (grupos.length === 0) return null
  if (chico) return <Chico valor={`${marcha} / ${total}`} unidad="en marcha" nota={nota}>{chico === 2 && <Parte n={marcha} total={total} />}</Chico>
  return <>
    <Encabezado contexto={`${marcha} / ${total} en marcha`} />
    <Linea grupos={grupos} />
  </>
}

// Aparte: las tarjetas (tiempo en el estado y corriente de la última hora) solo se piden si se dibujan
function Linea({ grupos }: { grupos: { sitio: string | null; items: Drive[] }[] }) {
  const gaugeZones = useConfigStore(s => s.config?.gaugeZones)
  const tarjetas = useTarjetas(useMemo(() => grupos.flatMap(g => g.items), [grupos]))
  return <MotorStrip grupos={grupos} gaugeZones={gaugeZones ?? {}} tarjetas={tarjetas} />
}
