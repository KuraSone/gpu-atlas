import { vendorOfArch, type Arch } from '../catalog/architectures'
import { categories } from '../catalog/data'
import { headings, type Group, type OptionIds } from '../catalog/filters'
import { kinds } from '../catalog/hardware'
import { outsideComputeLadder } from '../catalog/ladders'
import type { useCatalog } from '../catalog/useCatalog'
import { at } from '../lib/at'
import { mapValues } from '../lib/keys'
import { ArchitectureOption } from './ArchitectureFilter'
import Choices from './Choices'
import { FilterPanel } from './FilterPanel'
import OptionFacet from './OptionFacet'
import OptionGroups from './OptionGroups'
import VendorOptions from './VendorOptions'

export default function CatalogFilters({
  catalog,
  t,
  compact,
}: {
  catalog: ReturnType<typeof useCatalog>
  t: (text: string) => string
  compact: boolean
}) {
  const { filters, counts, ranked, pick } = catalog
  if (!counts) return null
  // The ladder leaves out what it cannot rank.
  const isRanked = (group: Group, id: string) => {
    if (!ranked) return true
    if (group === 'vendor') return ranked.has(id as OptionIds['vendor'])
    if (outsideComputeLadder(group, id)) return false
    return group !== 'arch' || ranked.has(vendorOfArch(id as Arch))
  }
  const itemsOf = <G extends Group>(group: G) => {
    const ticked: string[] = filters[group]
    return counts
      .get(group)!
      .filter(({ id }) => ticked.includes(id) || isRanked(group, id))
      .map((item) => ({ ...item, id: item.id as OptionIds[G], title: t(item.title) }))
  }
  const facet = <G extends Group>(group: G) => {
    const items = Object.fromEntries(itemsOf(group).map((item) => [item.id, item]))
    return {
      t,
      title: t(headings[group]),
      ids: Object.keys(items) as OptionIds[G][],
      selected: filters[group],
      change: (ids: OptionIds[G][]) => pick(group, ids as (typeof filters)[G]),
      count: (id: OptionIds[G]) => at(items, id).count,
      labelOf: (id: OptionIds[G]) => at(items, id).title,
    }
  }
  const vendors = facet('vendor')
  return (
    <FilterPanel
      id="filter-options"
      t={t}
      compact={compact}
      open={catalog.filtersOpen}
      expand={catalog.expandFilters}
      count={catalog.filterCount}
      total={catalog.rows.length}
      reset={catalog.reset}
      query={filters.query}
      search={catalog.search}
      placeholder={t('搜索型号或核心代号')}
    >
      <div>
        <Choices
          className="version-switch"
          label={t(headings.version)}
          options={itemsOf('version').map(({ id, title, count }) => ({
            id,
            label: title,
            title: title + ' (' + count + ')',
          }))}
          value={filters.version[0] ?? 'all'}
          pick={(id) => pick('version', id === 'all' ? [] : [id])}
        />
      </div>
      {vendors.ids.length > 1 && (
        <OptionFacet {...vendors} arrange={(list) => <VendorOptions t={t} {...list} />} />
      )}
      <OptionFacet
        {...facet('scope')}
        hintOf={(id) => kinds[id].hint && t(kinds[id].hint)}
        arrange={(list) => (
          <OptionGroups
            {...list}
            labels={mapValues(categories, t)}
            groupOf={(id) => kinds[id].category}
            dots
          />
        )}
      />
      <OptionFacet
        {...facet('arch')}
        folded
        arrange={(list) => <OptionGroups {...list} lead={filters.vendor} groupOf={vendorOfArch} />}
        option={(id, state) => <ArchitectureOption key={id} arch={id} t={t} {...state} />}
      />
      <OptionFacet {...facet('memory')} folded className="capacity-list" />
    </FilterPanel>
  )
}
