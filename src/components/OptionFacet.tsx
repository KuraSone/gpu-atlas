import type { ReactNode } from 'react'
import { flip } from '../lib/utils'
import { Facet, FilterOption } from './FilterPanel'

type State = { checked: boolean; pick: () => void; count: number }
/** What an arrangement of the options needs, such as one under headings. */
export type OptionList<Id extends string> = {
  ids: Id[]
  selected: Id[]
  change: (selected: Id[]) => void
  count: (id: Id) => number
  render: (id: Id) => ReactNode
}

/** A group of boxes in a filter. Without `arrange` they follow one another. */
export default function OptionFacet<Id extends string>({
  t,
  title,
  ids,
  selected,
  change,
  count,
  labelOf,
  hintOf,
  dots,
  folded,
  className,
  arrange,
  option,
}: Omit<OptionList<Id>, 'render'> & {
  t: (text: string) => string
  title: string
  /** The names of the options, already translated. */
  labelOf: (id: Id) => string
  hintOf?: (id: Id) => string | undefined
  /** Whether each option shows its colour. */
  dots?: boolean
  folded?: boolean
  className?: string
  arrange?: (list: OptionList<Id>) => ReactNode
  /** Draws an option that is more than a box with a name. */
  option?: (id: Id, state: State) => ReactNode
}) {
  const render = (id: Id) => {
    const state = {
      checked: selected.includes(id),
      pick: () => change(flip(selected, id)),
      count: count(id),
    }
    return (
      option?.(id, state) ?? (
        <FilterOption
          key={id}
          label={labelOf(id)}
          title={hintOf?.(id)}
          dot={dots ? id : undefined}
          {...state}
        />
      )
    )
  }
  return (
    <Facet
      t={t}
      title={title}
      picked={ids.filter((id) => selected.includes(id)).map(labelOf)}
      folded={folded}
      className={className}
    >
      {arrange ? arrange({ ids, selected, change, count, render }) : ids.map(render)}
    </Facet>
  )
}
