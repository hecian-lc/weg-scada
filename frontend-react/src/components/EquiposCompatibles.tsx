import { useState } from 'react'
import { Link } from 'react-router'
import { Input } from './ui/input'
import { buscarCompatibles } from '@/lib/compatibles'

// Modelos que la app sabe leer (administrador). agregables: secciones de Ajustes donde este usuario puede dar de alta
export default function EquiposCompatibles({ agregables }: { agregables: Set<string> }) {
  const [texto, setTexto] = useState('')
  const grupos = buscarCompatibles(texto)
  return (
    <aside aria-labelledby="t-compatibles" className="flex flex-col gap-2.5 border bg-card px-3.5 py-3">
      <h2 id="t-compatibles" className="text-xl font-semibold">Equipos compatibles</h2>
      <p className="text-xs text-muted-foreground">Modelos que la app sabe leer. «Agregar» abre la sección donde se da de alta.</p>
      <Input type="search" value={texto} onChange={e => setTexto(e.target.value)} placeholder="Buscar modelo o marca" aria-label="Buscar modelo o marca" />
      <div aria-live="polite" className="flex flex-col">
        {grupos.map(g => (
          <section key={g.titulo} aria-label={g.titulo}>
            <h3 className="pt-1.5 pb-0.5 text-sm font-semibold text-muted-foreground">{g.titulo}</h3>
            {g.modelos.map(m => (
              <div key={m.nombre} className="flex items-center gap-2 border-b py-1 text-[13px]">
                <span className="min-w-0 leading-tight"><span className="block font-semibold">{m.nombre}</span><span className="text-xs text-muted-foreground">{m.proto}</span></span>
                {agregables.has(g.seccion) && <Link to={`/ajustes?tab=${g.seccion}`} aria-label={`Agregar ${m.nombre}`} className="hlc-btn hlc-btn--secundario hlc-btn--compacto ml-auto max-md:[--alto:44px]">Agregar</Link>}
              </div>
            ))}
          </section>
        ))}
        {!grupos.length && <p className="py-2 text-sm text-muted-foreground">Ningún modelo coincide con «{texto.trim()}».</p>}
      </div>
      <p className="text-xs text-muted-foreground">¿No está tu equipo? En reconectadores, reguladores y generadores elegí «Otro» y cargá su mapa de registros.</p>
    </aside>
  )
}
