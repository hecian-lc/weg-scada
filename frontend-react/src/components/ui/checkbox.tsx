import * as React from 'react'
import { cn } from '@/lib/utils'

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange' | 'checked'> {
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
}

// Casilla de la marca HECIAN LC (.hlc-casilla): 16 px, radio 3, marcada en el color de acción. Es un
// <input type="checkbox"> real: el teclado, los formularios y los lectores de pantalla funcionan solos.
export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, checked = false, onCheckedChange, ...props }, ref) => (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={e => onCheckedChange?.(e.target.checked)}
      className={cn('hlc-casilla peer', className)}
      {...props}
    />
  )
)
Checkbox.displayName = 'Checkbox'
