import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useSlidingMark } from '../lib/motion'

const current = '[aria-pressed=true]'

/** A row of buttons with one pressed. Its highlight slides over from the previous one. */
export default function Choices<Id extends string>({
  className,
  label,
  options,
  value,
  pick,
}: {
  className: string
  // Names the group for screen readers.
  label?: string
  options: { id: Id; label: ReactNode; title?: string }[]
  value: Id
  pick: (id: Id) => void
}) {
  const bar = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const row = bar.current!
    const pressed = row.querySelector<HTMLElement>(current)
    // On a phone the row may scroll. Centring the pressed button also brings its neighbours into reach.
    if (pressed) row.scrollLeft = pressed.offsetLeft - (row.clientWidth - pressed.offsetWidth) / 2
  }, [value])
  useSlidingMark(bar, current, '::before', value)
  return (
    <div className={'choices ' + className} ref={bar} role={label && 'group'} aria-label={label}>
      {options.map(({ id, label, title }) => (
        <button key={id} title={title} aria-pressed={id === value} onClick={() => id !== value && pick(id)}>
          {label}
        </button>
      ))}
    </div>
  )
}
