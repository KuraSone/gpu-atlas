import type { ComponentProps } from 'react'
import { Popover } from 'radix-ui'
import display from '../../data/catalog/display.json'
import { at } from '../lib/at'

const torch: Record<string, string> = display.torch

/** A button that says in plain words what the current metric tells, how PyTorch names it, and how its figures count. */
export default function MetricInfo({
  metric,
  name,
  hint,
  t,
  ...button
}: {
  metric: string
  name: string
  hint?: string
  t: (text: string) => string
} & ComponentProps<'button'>) {
  return (
    <Popover.Root>
      <Popover.Trigger type="button" {...button} />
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
          <p>{t(at(display.about, metric))}</p>
          {torch[metric] && <code>{torch[metric]}</code>}
          {hint && <small>{hint}</small>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
