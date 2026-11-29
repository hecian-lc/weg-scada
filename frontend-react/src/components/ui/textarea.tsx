import * as React from 'react'
import { cn } from '@/lib/utils'

// Texto de varias líneas de la marca (.hlc-area): licencias, códigos de enlace; en mono 12 px.
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea className={cn('hlc-area font-mono text-xs', className)} ref={ref} {...props} />
  )
)
Textarea.displayName = 'Textarea'
