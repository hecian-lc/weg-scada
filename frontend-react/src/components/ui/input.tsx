import * as React from 'react'
import { cn } from '@/lib/utils'

// Campo de la marca HECIAN LC (.hlc-entrada): 32 px (44 px en pantallas táctiles), borde que llega a 3:1 y foco de
// 2 px. Con error: aria-invalid (borde de 2 px en el color del texto, sin rojo) y el mensaje en .hlc-error.
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn('hlc-entrada file:border-0 file:bg-transparent file:text-sm file:font-medium', className)}
      ref={ref}
      {...props}
    />
  )
)
Input.displayName = 'Input'
