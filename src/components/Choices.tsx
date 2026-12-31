import { useLayoutEffect, useRef } from 'react'
import { useSlidingMark } from '../lib/motion'

const current = '[aria-pressed=true]'

/** A row of buttons with one pressed. Its highlight slides over from the previous one. */
export default function Choices<Id extends string>({
  className,
  options,
  value,
  pick,
}: {
  className: string
  options: { id: Id; label: string }[]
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
    <div className={'choices ' + className} ref={bar}>
      {options.map(({ id, label }) => (
        <button key={id} aria-pressed={id === value} onClick={() => id !== value && pick(id)}>
          {label}
        </button>
      ))}
    </div>
  )
}
