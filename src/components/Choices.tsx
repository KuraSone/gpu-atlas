import { useRef, type ReactNode } from 'react'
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
  options: { id: Id; label: string; title?: string; icon?: ReactNode }[]
  /** Nothing is pressed without a value. */
  value: Id | undefined
  pick: (id: Id) => void
}) {
  const bar = useRef<HTMLDivElement>(null)
  useSlidingMark(bar, current, '::before', value ?? '')
  return (
    <div className={'choices ' + className} ref={bar} role={label && 'group'} aria-label={label}>
      {options.map(({ id, label, title, icon }) => (
        <button key={id} title={title} aria-pressed={id === value} onClick={() => id !== value && pick(id)}>
          {icon}
          {label}
        </button>
      ))}
    </div>
  )
}
