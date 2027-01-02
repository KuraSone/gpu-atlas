import { useState } from 'react'
import { Popover } from 'radix-ui'
import { Info } from 'lucide-react'
import { archRelease } from '../catalog/filters'
import { seriesOfArchitecture } from '../catalog/gameArchitecture'
import { cn } from '../lib/utils'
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
          <small>{count || null}</small>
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
