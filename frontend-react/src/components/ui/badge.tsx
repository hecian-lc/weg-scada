import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

// Insignia de la marca HECIAN LC (.hlc-insignia): contador o rótulo neutro («Admin», «PLC M241»). Nunca para
// estados de alarma ni de equipo: para eso, Chip con el símbolo unificado (CampoBase, SimboloEstado).
// default = relleno en el color de acción; el resto, contorno neutro. Las variantes de color de antes (success,
// warning, info, purple, destructive) quedan como nombre por compatibilidad y se ven neutras.
const badgeVariants = cva('hlc-insignia', {
  variants: {
    variant: {
      default: 'hlc-insignia--accion',
      secondary: '',
      outline: '',
      destructive: '',
      success: '',
      warning: '',
      info: '',
      purple: ''
    }
  },
  defaultVariants: { variant: 'default' }
})

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}
