import * as React from 'react'
import { cn } from '@/lib/utils'

export function Badge({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="badge"
      className={cn(
        'inline-flex items-center justify-center rounded-md border px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap transition-colors border-transparent bg-secondary text-muted-foreground',
        className,
      )}
      {...props}
    />
  )
}
