import * as React from 'react'
import { cn } from '@/lib/utils'
import { MarcoTabla } from './marco-tabla'

// Tabla de la marca HECIAN LC (.hlc-tabla dentro de .hlc-tabla-marco): encabezado en versalitas de 11 px atenuado,
// filas con divisor y resaltado al pasar; si no entra, las filas pasan a fichas (MarcoTabla).
// Fila seleccionada: data-state="selected" o aria-selected.
export const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement>>(
  ({ className, ...props }, ref) => (
    <MarcoTabla className="hlc-tabla-marco">
      <table ref={ref} className={cn('hlc-tabla caption-bottom', className)} {...props} />
    </MarcoTabla>
  )
)
Table.displayName = 'Table'

export const TableHeader = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  (props, ref) => <thead ref={ref} {...props} />
)
TableHeader.displayName = 'TableHeader'

export const TableBody = React.forwardRef<HTMLTableSectionElement, React.HTMLAttributes<HTMLTableSectionElement>>(
  (props, ref) => <tbody ref={ref} {...props} />
)
TableBody.displayName = 'TableBody'

export const TableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  ({ className, ...props }, ref) => (
    <tr ref={ref} className={cn('data-[state=selected]:bg-(--hlc-sel-fondo) data-[state=selected]:shadow-[inset_3px_0_0_var(--hlc-accion)]', className)} {...props} />
  )
)
TableRow.displayName = 'TableRow'

export const TableHead = React.forwardRef<HTMLTableCellElement, React.ThHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => <th ref={ref} className={cn('has-[[role=checkbox]]:pr-0', className)} {...props} />
)
TableHead.displayName = 'TableHead'

export const TableCell = React.forwardRef<HTMLTableCellElement, React.TdHTMLAttributes<HTMLTableCellElement>>(
  ({ className, ...props }, ref) => <td ref={ref} className={cn('has-[[role=checkbox]]:pr-0', className)} {...props} />
)
TableCell.displayName = 'TableCell'
