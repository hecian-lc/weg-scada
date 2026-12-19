import { Link } from 'react-router'
import type { ReactNode } from 'react'

// Encabezado del detalle de un equipo: ruta, nombre, de qué equipo se trata, su estado y los accesos a otras vistas
export default function EncabezadoDetalle({ grupo, a, nombre, datos, estado, acciones }: {
  grupo: string; a: string; nombre: string; datos: (string | null | undefined | false)[]; estado: ReactNode; acciones: ReactNode
}) {
  const enlace = 'inline-flex items-center hover:underline max-md:min-h-11'
  return (
    <>
      <nav aria-label="Ruta" className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
        <Link to="/equipos" className={enlace}>Equipos</Link><span aria-hidden>›</span>
        <Link to={a} className={enlace}>{grupo}</Link><span aria-hidden>›</span>
        <span aria-current="page" className="font-semibold text-foreground">{nombre}</span>
      </nav>
      <section aria-label={nombre} className="flex flex-wrap items-center gap-x-3.5 gap-y-2 border bg-card px-4 py-3.5">
        <h1 className="text-[28px] leading-none font-semibold">{nombre}</h1>
        <span className="font-mono text-xs font-medium text-muted-foreground">{datos.filter(Boolean).join(' · ')}</span>
        {estado}
        <div className="ml-auto flex flex-wrap gap-2 max-md:ml-0">{acciones}</div>
      </section>
    </>
  )
}
