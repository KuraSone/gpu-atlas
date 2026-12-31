import { memo, useEffect, useState, type ReactNode } from 'react'

const step = 40

type Render<T> = (row: T, index: number) => ReactNode
// Adding a step leaves the rows already on the page untouched.
const Row = memo(function Row({
  row,
  index,
  render,
}: {
  row: unknown
  index: number
  render: Render<unknown>
}) {
  return render(row, index)
})

// The first rows fill the screen at once. The rest follow in small steps, so opening a long list
// never blocks the page, and every row still ends up in the document for find-in-page.
export default function GradualRows<T>({
  rows,
  rowKey,
  render,
  view,
}: {
  rows: T[]
  rowKey: (row: T) => string
  render: Render<T>
  // A new metric, order or filter starts again with the first rows. Hiding one row does not.
  view: string
}) {
  const [shown, setShown] = useState(step)
  const [current, setCurrent] = useState(view)
  if (current !== view) {
    setCurrent(view)
    setShown(step)
  }
  const pending = shown < rows.length
  useEffect(() => {
    if (!pending) return
    const timer = setTimeout(() => setShown(shown + step), 16)
    return () => clearTimeout(timer)
  }, [pending, shown])
  return rows
    .slice(0, shown)
    .map((row, index) => <Row key={rowKey(row)} row={row} index={index} render={render as Render<unknown>} />)
}
