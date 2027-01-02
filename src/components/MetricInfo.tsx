import type { ByField, Metric } from '../catalog/fields'
import type { ComponentProps } from 'react'
import { Popover } from 'radix-ui'
import display from '../../data/catalog/display.json'
import { Info } from 'lucide-react'

const about: ByField<string> = display.about

/**
 * A button that says in plain words what the current metric tells, when PyTorch uses it, and how its figures count.
 * A metric whose name says it all has no button.
 */
export default function MetricInfo({
  metric,
  name,
  hint,
  t,
  children,
  ...button
}: {
  metric: Metric
  name: string
  hint?: string
  t: (text: string) => string
} & ComponentProps<'button'>) {
  const text = about[metric]
  if (!text) return children && <span className="plain-metric">{children}</span>
  return (
    <Popover.Root>
      <Popover.Trigger type="button" {...button}>
        {children} <Info />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="metric-tip"
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          aria-label={name}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <b>{name}</b>
          <p>{t(text)}</p>
          {hint && <small>{hint}</small>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
