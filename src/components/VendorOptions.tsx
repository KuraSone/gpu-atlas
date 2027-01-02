import type { ReactNode } from 'react'
import { isDomestic } from '../catalog/vendors'
import { SelectAll } from './FilterPanel'
import OptionGroups from './OptionGroups'

const domestic = 'domestic'

/** The vendors in a filter. Those from China share a heading, which ticks all of them. */
export default function VendorOptions<Id extends string>({
  t,
  ids,
  selected,
  change,
  count,
  render,
}: {
  t: (text: string) => string
  ids: Id[]
  selected: Id[]
  change: (selected: Id[]) => void
  count: (id: Id) => number
  render: (id: Id) => ReactNode
}) {
  const grouped = ids.filter(isDomestic)
  // A heading for a single vendor would only take room.
  const flat = grouped.length > 1 ? ids.filter((id) => !isDomestic(id)) : ids
  return (
    <>
      <SelectAll t={t} ids={ids} selected={selected} change={(all) => change(all ? ids : [])} />
      {flat.map(render)}
      {flat !== ids && (
        <OptionGroups
          ids={grouped}
          selected={selected}
          change={change}
          count={count}
          render={render}
          labels={{ [domestic]: t('中国') }}
          groupOf={() => domestic}
          unfolded={[domestic]}
        />
      )}
    </>
  )
}
