import { groups, headings, isDisplayMode, type Group } from '../catalog/filters'
import type { useCatalog } from '../catalog/useCatalog'
import { categories } from '../catalog/data'
import { kinds } from '../catalog/hardware'
import { at } from '../lib/at'
import { vendorOf } from '../catalog/vendors'
import { ArchitectureOption } from './ArchitectureFilter'
import OptionGroups from './OptionGroups'
import Choices from './Choices'
import { Facet, FilterOption, FilterPanel, SelectAll } from './FilterPanel'
import { outsideComputeLadder } from '../catalog/ladders'

// The groups most readers need. The others start folded.
const shownFirst: Group[] = ['vendor', 'scope']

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
  const listed = (group: Group, id: string) =>
    !ranked ||
    (group === 'vendor'
      ? ranked.has(id)
      : !outsideComputeLadder(group, id) && (group !== 'arch' || ranked.has(vendorOf({ arch: id }))))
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
        const selected = filters[group]
        const items = counts
          .get(group)!
          .filter(({ id }) => selected.includes(id) || listed(group, id))
          .map((item) => ({ ...item, title: t(item.title) }))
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
          const byId = new Map(items.map((item) => [item.id, item]))
          return (
            <Facet t={t} key={group} title={t(headings[group])} picked={names}>
              <OptionGroups
                ids={[...byId.keys()]}
                selected={selected}
                unfolded={Object.keys(categories)}
                change={(ids) => catalog.pick('scope', ids)}
                count={(id) => byId.get(id)!.count}
                labels={segments}
                groupOf={(id) => at(kinds, id).category}
                dots
                render={(id) => {
                  const { title, count } = byId.get(id)!
                  const { hint } = at(kinds, id)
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
          const totals = new Map(items.map(({ id, count }) => [id, count]))
          return (
            <Facet t={t} key={group} title={t(headings[group])} picked={names} folded>
              <OptionGroups
                ids={[...totals.keys()]}
                selected={selected}
                unfolded={filters.vendor}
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
        return (
          <Facet
            t={t}
            key={group}
            title={t(headings[group])}
            picked={names}
            folded={!shownFirst.includes(group)}
            className={group === 'memory' ? 'capacity-list' : group === 'video' ? 'scope-list' : undefined}
          >
            {group === 'vendor' && (
              <SelectAll
                t={t}
                ids={items.map(({ id }) => id)}
                selected={selected}
                change={(all) => catalog.pick(group, all ? items.map(({ id }) => id) : [])}
              />
            )}
            {items.map(({ id, title, count }) => (
              <FilterOption
                key={id}
                label={title}
                count={count}
                checked={selected.includes(id)}
                pick={() => select(group, id)}
                className={group === 'video' && isDisplayMode(id) ? 'single-form' : undefined}
              />
            ))}
          </Facet>
        )
      })}
    </FilterPanel>
  )
}
