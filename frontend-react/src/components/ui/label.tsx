import * as React from 'react'
import * as LabelPrimitive from '@radix-ui/react-label'
import { cn } from '@/lib/utils'

// Etiqueta de la marca (.hlc-etiqueta): 12 px, peso 500, en oración normal, encima del campo.
export const Label = React.forwardRef<
  React.ElementRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>
>(({ className, ...props }, ref) => (
  <LabelPrimitive.Root ref={ref} className={cn('hlc-etiqueta leading-tight peer-disabled:cursor-not-allowed', className)} {...props} />
))
Label.displayName = LabelPrimitive.Root.displayName
