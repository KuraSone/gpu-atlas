import { groups, headings, type Group, type OptionId, type OptionIds } from '../catalog/filters'
import { vendorOfArch, type Arch } from '../catalog/architectures'
import type { useCatalog } from '../catalog/useCatalog'
import { at } from '../lib/at'
import { categories } from '../catalog/data'
import { kinds } from '../catalog/hardware'
import { ArchitectureOption } from './ArchitectureFilter'
import OptionGroups from './OptionGroups'
import VendorOptions from './VendorOptions'
import Choices from './Choices'
import { Facet, FilterOption, FilterPanel } from './FilterPanel'
import { outsideComputeLadder } from '../catalog/ladders'

export default function CatalogFilters({
  catalog,
  t,
  compact,
}: {
  catalog: ReturnType<typeof useCatalog>
  t: (text: string) => string
  compact: boolean
}) {
  const { filters, filterCount, reset, search, counts, ranked, version, select, update } = catalog
  if (!counts) return null
  const segments = Object.fromEntries(Object.entries(categories).map(([id, label]) => [id, t(label)]))
  // The ladder leaves out what it cannot rank.
  const listed = (group: Group, id: OptionId) =>
    !ranked ||
    (group === 'vendor'
      ? ranked.has(id as OptionIds['vendor'])
      : !outsideComputeLadder(group, id) && (group !== 'arch' || ranked.has(vendorOfArch(id as Arch))))
  const itemsOf = <G extends Group>(group: G) => {
    const ticked: OptionId[] = filters[group]
    return counts
      .get(group)!
      .filter(({ id }) => ticked.includes(id) || listed(group, id))
      .map((item) => ({ ...item, id: item.id as OptionIds[G], title: t(item.title) }))
  }
  return (
    <FilterPanel
      id="filter-options"
      t={t}
      compact={compact}
      open={catalog.filtersOpen}
      expand={catalog.expandFilters}
      count={filterCount}
      total={catalog.rows.length}
      reset={reset}
      query={filters.query}
      search={search}
      placeholder={t('搜索型号或核心代号')}
    >
      {groups.map((group) => {
        const selected: OptionId[] = filters[group]
        const items = itemsOf(group)
        const names = items.filter(({ id }) => selected.includes(id)).map(({ title }) => title)
        if (group === 'vendor' && items.length < 2) return null
        if (group === 'version')
          return (
            <div key={group}>
              <Choices
                className="version-switch"
                label={t(headings.version)}
                options={items.map(({ id, title, count }) => ({
                  id,
                  label: title,
                  title: title + ' (' + count + ')',
                }))}
                value={version}
                pick={(id) => select('version', id)}
              />
            </div>
          )
        if (group === 'scope') {
          const byId = new Map(itemsOf(group).map((item) => [item.id, item]))
          return (
            <Facet t={t} key={group} title={t(headings[group])} picked={names}>
              <OptionGroups
                ids={[...byId.keys()]}
                selected={filters.scope}
                unfolded={Object.keys(categories)}
                change={(ids) => catalog.pick('scope', ids)}
                count={(id) => byId.get(id)!.count}
                labels={segments}
                groupOf={(id) => kinds[id].category}
                dots
                render={(id) => {
                  const { title, count } = byId.get(id)!
                  const { hint } = kinds[id]
                  return (
                    <FilterOption
                      key={id}
                      label={title}
                      count={count}
                      checked={selected.includes(id)}
                      pick={() => select(group, id)}
                      title={hint && t(hint)}
                    />
                  )
                }}
              />
            </Facet>
          )
        }
        if (group === 'arch') {
          const totals = new Map(itemsOf(group).map(({ id, count }) => [id, count]))
          return (
            <Facet t={t} key={group} title={t(headings[group])} picked={names} folded>
              <OptionGroups
                ids={[...totals.keys()]}
                selected={filters.arch}
                unfolded={filters.vendor}
                groupOf={vendorOfArch}
                change={(arch) => update((prev) => ({ ...prev, arch }))}
                count={(id) => totals.get(id)!}
                render={(id) => (
                  <ArchitectureOption
                    key={id}
                    arch={id}
                    t={t}
                    checked={selected.includes(id)}
                    pick={() => select(group, id)}
                    count={totals.get(id)!}
                  />
                )}
              />
            </Facet>
          )
        }
        const option = (id: OptionId) => {
          const { title, count } = at(
            items,
            items.findIndex((item) => item.id === id),
          )
          return (
            <FilterOption
              key={id}
              label={title}
              count={count}
              checked={selected.includes(id)}
              pick={() => select(group, id)}
            />
          )
        }
        const ids = items.map(({ id }) => id)
        return group === 'vendor' ? (
          <Facet t={t} key={group} title={t(headings[group])} picked={names}>
            <VendorOptions
              t={t}
              ids={ids as OptionIds['vendor'][]}
              selected={filters.vendor}
              change={(ids) => catalog.pick('vendor', ids)}
              count={(id) => items.find((item) => item.id === id)!.count}
              render={option}
            />
          </Facet>
        ) : (
          <Facet t={t} key={group} title={t(headings[group])} picked={names} folded className="capacity-list">
            {ids.map(option)}
          </Facet>
        )
      })}
    </FilterPanel>
  )
}
