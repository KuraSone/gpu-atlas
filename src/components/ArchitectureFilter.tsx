import { useState, type ReactNode } from 'react'
import { Popover } from 'radix-ui'
import { ChevronDown, Info } from 'lucide-react'
import { architecture } from '../catalog/architectures'
import { archRelease, newestArchFirst } from '../catalog/filters'
import { seriesOfArchitecture } from '../catalog/gameArchitecture'
import { vendorLabels } from '../catalog/vendors'
import { cn, flip } from '../lib/utils'
import { FilterOption } from './FilterPanel'
import { Checkbox } from './ui/checkbox'

type Translate = (text: string) => string
// The vendor stands above its architectures, and the full name would not fit.
const listedName = (arch: string) => arch.replace(/^.*（(代次未公布)）$/, '$1')
export function ArchitectureOption({
  arch,
  t,
  checked,
  pick,
  count,
}: {
  arch: string
  t: Translate
  checked: boolean
  pick: () => void
  count: number
}) {
  const [open, setOpen] = useState(false)
  // Beside the button the tip clears the list; narrow screens only have room above.
  const above = window.matchMedia('(width <= 47.5rem)').matches
  const name = t(arch)
  const caption = t('产品系列')
  const series = seriesOfArchitecture(arch)
  const released = archRelease[arch] && t('发布时间：') + archRelease[arch]
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className={cn('option architecture-option', checked && 'active', count === 0 && 'none')}>
        <label>
          <Checkbox
            aria-label={name}
            aria-description={[released, ...series].filter(Boolean).join(', ')}
            checked={checked}
            onCheckedChange={pick}
          />
          <span>{t(listedName(arch))}</span>
          <small>{count}</small>
        </label>
        <Popover.Trigger type="button" className="series-info" aria-label={name + ' · ' + caption}>
          <Info />
        </Popover.Trigger>
      </div>
      <Popover.Content
        className="series-tip"
        side={above ? 'top' : 'right'}
        sideOffset={4}
        collisionPadding={10}
        aria-label={caption}
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        {released && <div className="series-release">{released}</div>}
        {series.length > 0 && <div className="series-caption">{caption}</div>}
        {series.map((label) => (
          <span key={label}>{label}</span>
        ))}
        <Popover.Arrow />
      </Popover.Content>
    </Popover.Root>
  )
}

// Architectures under their vendor, newest first. The vendor row ticks or clears its whole group.
// Entries without a vendor follow at the end.
export function ArchitectureGroups({
  ids,
  selected,
  change,
  count,
  render,
  labels = vendorLabels,
  vendorOf = (id) => architecture(id).vendor,
  vendors,
}: {
  ids: string[]
  selected: string[]
  change: (selected: string[]) => void
  count: (id: string) => number
  render: (id: string) => ReactNode
  labels?: Record<string, string>
  vendorOf?: (id: string) => string | undefined
  /** The vendors picked in their own filter. Their architectures start unfolded. */
  vendors: string[]
}) {
  const [open, setOpen] = useState(() => [...vendors, ...selected.map(vendorOf)])
  const groups = Object.entries(labels).map(([vendor, label]) => {
    const list = ids.filter((id) => vendorOf(id) === vendor).sort(newestArchFirst)
    if (!list.length) return null
    const picked = list.filter((id) => selected.includes(id)).length
    const all = picked === list.length
    const others = selected.filter((id) => !list.includes(id))
    return (
      <div className="arch-group" key={vendor}>
        <div className={cn('arch-head', all && 'active')}>
          <FilterOption
            className="arch-parent"
            label={label}
            count={list.reduce((n, id) => n + count(id), 0)}
            checked={all || (picked > 0 && 'indeterminate')}
            pick={() => change(all ? others : [...others, ...list])}
          />
          <button
            type="button"
            aria-label={label + ' · ' + list.length}
            aria-expanded={open.includes(vendor)}
            onClick={() => setOpen(flip(open, vendor))}
          >
            <ChevronDown />
          </button>
        </div>
        <div className="arch-children">{list.map(render)}</div>
      </div>
    )
  })
  const rest = ids.filter((id) => !vendorOf(id))
  return (
    <>
      {groups}
      {rest.length > 0 && <div className="arch-group">{rest.map(render)}</div>}
    </>
  )
}
