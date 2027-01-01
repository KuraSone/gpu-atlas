import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { architecture } from '../catalog/architectures'
import { newestArchFirst } from '../catalog/filters'
import { vendorLabels } from '../catalog/vendors'
import { cn, flip } from '../lib/utils'
import { FilterOption } from './FilterPanel'

// Options under a heading that ticks or clears all of them, by default architectures under their vendor.
// Architectures run from new to old. Entries without a group follow at the end.
export default function OptionGroups({
  ids,
  selected,
  change,
  count,
  render,
  labels = vendorLabels,
  groupOf = (id) => architecture(id).vendor,
  unfolded,
  dots,
}: {
  ids: string[]
  selected: string[]
  change: (selected: string[]) => void
  count: (id: string) => number
  render: (id: string) => ReactNode
  labels?: Record<string, string>
  groupOf?: (id: string) => string | undefined
  /** The groups that start unfolded, beside those with a tick. */
  unfolded: string[]
  /** Whether the headings show the colour of their group. */
  dots?: boolean
}) {
  const [open, setOpen] = useState(() => [...unfolded, ...selected.map(groupOf)])
  const groups = Object.entries(labels).map(([group, label]) => {
    const list = ids.filter((id) => groupOf(id) === group).sort(newestArchFirst)
    if (!list.length) return null
    const picked = list.filter((id) => selected.includes(id)).length
    const all = picked === list.length
    const others = selected.filter((id) => !list.includes(id))
    return (
      <div className="arch-group" key={group}>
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
      {rest.length > 0 && <div className="arch-group">{rest.map(render)}</div>}
    </>
  )
}
