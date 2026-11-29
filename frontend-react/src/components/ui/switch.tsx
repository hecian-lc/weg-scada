import * as React from 'react'
import { cn } from '@/lib/utils'

export interface SwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'onChange' | 'checked'> {
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
}

// Interruptor de la marca HECIAN LC (.hlc-interruptor): 32 × 18 px, encendido en el color de acción (nunca en un
// color de estado). Es un <input type="checkbox" role="switch">; el nombre accesible lo da el Label o aria-label.
export const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(
  ({ className, checked = false, onCheckedChange, ...props }, ref) => (
    <input
      ref={ref}
      type="checkbox"
      role="switch"
      checked={checked}
      onChange={e => onCheckedChange?.(e.target.checked)}
      className={cn('hlc-interruptor peer cursor-pointer disabled:cursor-not-allowed', className)}
      {...props}
    />
  )
)
Switch.displayName = 'Switch'
