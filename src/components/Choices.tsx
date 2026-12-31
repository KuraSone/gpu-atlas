import { useLayoutEffect, useRef } from 'react'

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
  const last = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const row = bar.current!
    const to = row.querySelector<HTMLElement>('[aria-pressed=true]')
    const from = last.current
    last.current = to
    if (!to) return
    // On a phone the row may scroll. Centring the pressed button also brings its neighbours into reach.
    row.scrollLeft = to.offsetLeft - (row.clientWidth - to.offsetWidth) / 2
    if (!from || from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const centre = (e: HTMLElement) => e.offsetLeft + e.offsetWidth / 2
    const move = `translate(${centre(from) - centre(to)}px, ${from.offsetTop - to.offsetTop}px)`
    // Only a transform, so it stays smooth while the list below is drawn.
    to.animate(
      [{ transform: `${move} scaleX(${from.offsetWidth / to.offsetWidth})` }, { transform: 'none' }],
      {
        duration: 260,
        easing: 'cubic-bezier(0.3, 0.8, 0.3, 1)',
        pseudoElement: '::before',
      },
    )
  }, [value])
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
