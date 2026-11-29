import * as React from 'react'
import { cn } from '@/lib/utils'

// Contenedor de sección: superficie de panel de la marca (.hlc-panel: fondo de panel, borde de 1 px, radio 3, sin
// sombra). El relleno lo pone cada pantalla (p-3, p-4…).
export const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => <div ref={ref} className={cn('hlc-panel', className)} {...props} />
)
Card.displayName = 'Card'
