import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { newestArchFirst } from '../catalog/filters'
import { vendorLabels } from '../catalog/vendors'
import { cn, flip } from '../lib/utils'
import { FilterOption } from './FilterPanel'

// Options under a heading that ticks or clears all of them.
// Architectures run from new to old. Entries without a group follow at the end.
export default function OptionGroups<Id extends string>({
  ids,
  selected,
  change,
  count,
  render,
  labels = vendorLabels,
  groupOf,
  lead = [],
  dots,
}: {
  ids: Id[]
  selected: Id[]
  change: (selected: Id[]) => void
  count: (id: Id) => number
  render: (id: Id) => ReactNode
  labels?: Record<string, string>
  groupOf: (id: Id) => string | undefined
  /** The groups ticked in the filter above. A single one starts unfolded. */
  lead?: string[]
  /** Whether the headings show the colour of their group. */
  dots?: boolean
}) {
  const listOf = (group: string) => ids.filter((id) => groupOf(id) === group).sort(newestArchFirst)
  // The box of a heading tells all or nothing by itself. Only a part has to be seen.
  const [open, setOpen] = useState(() =>
    Object.keys(labels).filter((group) => {
      const ticks = new Set(listOf(group).map((id) => selected.includes(id)))
      return ticks.size > 1 || (lead.length === 1 && lead[0] === group)
    }),
  )
  const groups = Object.entries(labels).map(([group, label]) => {
    const list = listOf(group)
    if (!list.length) return null
    const picked = list.filter((id) => selected.includes(id)).length
    const all = picked === list.length
    const others = selected.filter((id) => !list.includes(id))
    return (
      <div key={group}>
        <div className={cn('arch-head', all && 'active')}>
          <FilterOption
            className="arch-parent"
            label={label}
            dot={dots ? group : undefined}
            count={list.reduce((n, id) => n + count(id), 0)}
            checked={all || (picked > 0 && 'indeterminate')}
            pick={() => change(all ? others : [...others, ...list])}
          />
          <button
            type="button"
            aria-label={label + ' · ' + list.length}
            aria-expanded={open.includes(group)}
            onClick={() => setOpen(flip(open, group))}
          >
            <ChevronDown />
          </button>
        </div>
        <div className="arch-children">{list.map(render)}</div>
      </div>
    )
  })
  const rest = ids.filter((id) => !groupOf(id))
  return (
    <>
      {groups}
      {rest.length > 0 && <div>{rest.map(render)}</div>}
    </>
  )
}
