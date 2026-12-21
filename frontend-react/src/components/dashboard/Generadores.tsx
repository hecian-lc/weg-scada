import { useNavigate } from 'react-router'
import { useDrivesStore } from '../../store/drives'
import { useConfigStore } from '../../store/config'
import GenCard from '../GenCard'
import { resumenGeneradores } from '@/lib/chico'
import Chico, { Parte } from './Chico'
import { Encabezado, type GadgetProps } from './GadgetMarco'

// Las mismas tarjetas que la pestaña Generadores de Equipos; clic → detalle
export default function Generadores({ chico }: GadgetProps<Record<string, never>>) {
  const gens = useConfigStore(s => s.config?.generadores)
  const campo = useDrivesStore(s => s.campo)
  const navigate = useNavigate()
  const lista = (gens ?? []).filter(c => c.enabled !== false)
  if (lista.length === 0) return <p className="text-sm text-muted-foreground">Todavía no hay generadores.</p>
  const { marcha, total, nota } = resumenGeneradores(lista.map(c => campo.get(c.name)))
  if (chico) return <Chico valor={`${marcha} / ${total}`} unidad="en marcha" nota={nota}>{chico === 2 && <Parte n={marcha} total={total} />}</Chico>
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(280px, 100%), 1fr))' }}>
      <Encabezado contexto={`${marcha} / ${total} en marcha`} />
      {lista.map(c => <GenCard key={c.name} cfg={c} st={campo.get(c.name)} onOpen={() => navigate(`/generadores/${encodeURIComponent(c.name)}`)} />)}
    </div>
  )
}
