import { groups, headings, isSingle, isDisplayMode, formHints, type Group } from '../catalog/filters'
import type { useCatalog } from '../catalog/useCatalog'
import { vendorOf } from '../catalog/vendors'
import { ArchitectureGroups, ArchitectureOption } from './ArchitectureFilter'
import Choices from './Choices'
import { Facet, FilterOption, FilterPanel } from './FilterPanel'
import { outsideComputeLadder } from '../catalog/ladders'

// The groups most readers need. The others start folded.
const shownFirst: Group[] = ['vendor', 'category', 'scope']

export default function CatalogFilters({
  catalog,
  t,
  compact,
  open,
  expand,
}: {
  catalog: ReturnType<typeof useCatalog>
  t: (text: string) => string
  compact: boolean
  open: boolean
  expand: (open: boolean) => void
}) {
  const { filters, filterCount, reset, search, counts, ranked, version, select, update } = catalog
  if (!counts) return null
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
      open={open}
      expand={expand}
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
        if (group === 'arch') {
          const totals = new Map(items.map(({ id, count }) => [id, count]))
          return (
            <Facet t={t} key={group} title={t(headings[group])} picked={names} folded>
              <ArchitectureGroups
                ids={[...totals.keys()]}
                selected={selected}
                vendors={filters.vendor}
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
            className={
              group === 'memory'
                ? 'capacity-list'
                : group === 'scope' || group === 'video'
                  ? 'scope-list'
                  : undefined
            }
          >
            {items.map(({ id, title, count }) => (
              <FilterOption
                key={id}
                label={title}
                count={count}
                checked={selected.includes(id)}
                pick={() => select(group, id)}
                dot={group === 'category' ? id : undefined}
                title={group === 'scope' && formHints[id] ? t(formHints[id]) : undefined}
                className={
                  (group === 'scope' && isSingle(id)) || (group === 'video' && isDisplayMode(id))
                    ? 'single-form'
                    : undefined
                }
              />
            ))}
          </Facet>
        )
      })}
    </FilterPanel>
  )
}
