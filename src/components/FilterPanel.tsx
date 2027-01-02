import { Fragment, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react'
import { cn } from '../lib/utils'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Checkbox } from './ui/checkbox'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'
import { Input } from './ui/input'

type Translate = (text: string) => string
type PanelProps = {
  t: Translate
  id: string
  compact: boolean
  open: boolean
  expand: (open: boolean) => void
  count: number
  /** How many cards are left. */
  total: number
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
  total,
  reset,
  placeholder,
  query,
  search,
  children,
}: PanelProps) {
  const [round, setRound] = useState(0)
  // Made anew by a reset, so that the groups fold as they do at the start.
  const groups = <Fragment key={round}>{children}</Fragment>
  const startOver = () => {
    reset()
    setRound(round + 1)
  }
  const title = (
    <>
      <span className="filter-title">{t('筛选条件')}</span>
      {count > 0 && <Badge>{count}</Badge>}
    </>
  )
  const clear = (
    <Button variant="ghost" size="sm" className="reset h-7 px-2" onClick={startOver}>
      <RotateCcw className="size-3.5" />
      <span>{t('重置')}</span>
    </Button>
  )
  const field = (
    <div className="search-field relative">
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
  )
  // A phone keeps the page for its content and opens the filters from the toolbar.
  if (compact)
    return (
      open && (
        <Dialog open onOpenChange={() => expand(false)}>
          <DialogContent
            className="dialog filter-sheet p-0"
            closeLabel={t('关闭')}
            // The first field would bring up the keyboard.
            onOpenAutoFocus={(e) => e.preventDefault()}
          >
            <DialogHeader>
              <DialogTitle className="filter">{title}</DialogTitle>
              {clear}
            </DialogHeader>
            {field}
            <div className="dialog-body options" id={id}>
              {groups}
            </div>
            <div className="picker-actions">
              <Button className="primary" onClick={() => expand(false)}>
                {t('查看结果')} · {total}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )
    )
  return (
    <aside className={'panel ' + (open ? 'open' : '')}>
      <div className="flex items-center justify-between">
        <button className="filter" aria-expanded={!open} aria-controls={id} onClick={() => expand(!open)}>
          <SlidersHorizontal />
          {title}
          <ChevronDown className="mob" />
        </button>
        {clear}
      </div>
      {field}
      <div className="options" id={id}>
        {groups}
      </div>
    </aside>
  )
}

export function Facet({
  t,
  title,
  picked,
  folded = false,
  className,
  children,
}: {
  t: Translate
  title: string
  /** The names of the ticked options. A folded group shows them beside its title. */
  picked: string[]
  /** Starts closed, for a group that is needed less often. */
  folded?: boolean
  className?: string
  children: ReactNode
}) {
  const [visit, setVisit] = useState(0)
  const details = useRef<HTMLDetailsElement>(null)
  return (
    <details className="facet" ref={details} open={!folded}>
      <summary onClick={() => !details.current?.open && setVisit(visit + 1)}>
        <span>{title}</span>
        {picked.length > 0 && <Badge>{picked.length}</Badge>}
        {/* Without a tick a group leaves nothing out, which the empty boxes alone would not tell. */}
        <small className={picked.length ? undefined : 'all'}>{picked.join(' · ') || t('全部')}</small>
        <ChevronDown aria-hidden="true" />
      </summary>
      {/* Opened anew, so that what it unfolds follows the other filters then, and never moves under a reader. */}
      <div key={visit} className={className}>
        {children}
      </div>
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
      {count != null && <small>{count || null}</small>}
    </label>
  )
}

/** Leads a list of options, and ticks or clears all of them. */
export function SelectAll({
  t,
  ids,
  selected,
  change,
}: {
  t: Translate
  ids: string[]
  selected: string[]
  change: (all: boolean) => void
}) {
  const picked = ids.filter((id) => selected.includes(id)).length
  const all = picked === ids.length
  return (
    <FilterOption
      className="every-option"
      label={t('全选')}
      checked={all || (picked > 0 && 'indeterminate')}
      pick={() => change(!all)}
    />
  )
}
