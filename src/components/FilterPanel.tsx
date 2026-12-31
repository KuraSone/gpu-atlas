import type { ReactNode } from 'react'
import { ChevronDown, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react'
import { cn } from '../lib/utils'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Checkbox } from './ui/checkbox'
import { Input } from './ui/input'

type Translate = (text: string) => string
type PanelProps = {
  t: Translate
  id: string
  compact: boolean
  open: boolean
  expand: (open: boolean) => void
  count: number
  reset: () => void
  placeholder: string
  query: string
  search: (query: string) => void
  children: ReactNode
}

export function FilterPanel({
  t,
  id,
  compact,
  open,
  expand,
  count,
  reset,
  placeholder,
  query,
  search,
  children,
}: PanelProps) {
  return (
    <aside className={'panel ' + (open ? 'open' : '')}>
      <div className="flex items-center justify-between">
        <button
          className="filter"
          aria-expanded={compact ? open : !open}
          aria-controls={id}
          onClick={() => expand(!open)}
        >
          <SlidersHorizontal />
          <span className="filter-title">{t('筛选条件')}</span>
          {count > 0 && <Badge variant="secondary">{count}</Badge>}
          <ChevronDown className="mob" />
        </button>
        <Button variant="ghost" size="sm" className="reset h-7 px-2" onClick={reset}>
          <RotateCcw className="size-3.5" />
          <span>{t('重置')}</span>
        </Button>
      </div>
      <div className="relative mt-3 mb-2">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label={placeholder}
          value={query}
          placeholder={placeholder}
          className="h-9 pr-8 pl-8"
          onChange={(e) => search(e.target.value)}
        />
        {query && (
          <button
            className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            aria-label={t('清空搜索')}
            onClick={() => search('')}
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>
      <div className="options" id={id}>
        {children}
      </div>
    </aside>
  )
}

export function Facet({
  title,
  count,
  className,
  children,
}: {
  title: string
  count: number
  className?: string
  children: ReactNode
}) {
  return (
    <details className="facet" open>
      <summary>
        {title}
        {count > 0 && <Badge variant="secondary">{count}</Badge>}
        <ChevronDown aria-hidden="true" />
      </summary>
      <div className={className}>{children}</div>
    </details>
  )
}

// A coloured marker for a vendor, a brand or a category.
const Dot = ({ id }: { id: string }) => (
  <svg aria-hidden="true" className={'dot ' + id} viewBox="0 0 10 10">
    <circle cx="5" cy="5" r="5" />
  </svg>
)

export function FilterOption({
  label,
  count,
  checked,
  pick,
  dot,
  title,
  className,
}: {
  label: string
  count?: number
  checked: boolean | 'indeterminate'
  pick: () => void
  dot?: string
  title?: string
  className?: string
}) {
  return (
    <label
      title={title}
      className={cn('option', checked === true && 'active', count === 0 && 'none', className)}
    >
      <Checkbox aria-label={label} checked={checked} onCheckedChange={pick} />
      {dot && <Dot id={dot} />}
      <span>{label}</span>
      {count != null && <small>{count}</small>}
    </label>
  )
}
