import { at } from '../lib/at'
import display from '../../data/catalog/display.json'
import { useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { Button } from './ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table'
import { vendorOfArch } from '../catalog/architectures'
import type { Category } from '../catalog/fields'
import OptionGroups from './OptionGroups'
import VendorOptions from './VendorOptions'
import { Facet, FilterOption, FilterPanel } from './FilterPanel'
import FilterBar from './FilterBar'
import Toolbar from './Toolbar'
import Choices from './Choices'
import ChipDialog from './ChipDialog'
import GradualRows from './GradualRows'
import { ChipValue, chipFieldTitle, chipText } from './chipDisplay'
import { localUnit } from './gpuDisplay'
import { chipList, chipUnit, sortIds, sortKeys, type Chip, type SortKey } from '../catalog/chipCatalog'
import { vendorLabels } from '../catalog/vendors'
import { brandedNames, compactText } from '../catalog/search'
import { consoleBrandOf, headings, vendorOptions, type OptionIds as CatalogOptions } from '../catalog/filters'
import { architectures, attributes, categories, type ListedGPU } from '../catalog/data'
import { sections } from '../catalog/sections'
import { modelName } from '../i18n'
import { RowSlide } from '../lib/motion'
import { useFilters } from '../lib/useFilters'
import { flip } from '../lib/utils'

const groups = ['vendor', 'arch', 'category'] as const
type Group = (typeof groups)[number]
type OptionIds = Pick<CatalogOptions, 'vendor' | 'arch'> & { category: Category }
type Options = { [G in Group]: OptionIds[G][] }
export type ChipView = Options & { query: string; key: SortKey; asc: boolean }
const defaultView: ChipView = {
  vendor: [],
  arch: [],
  category: [],
  query: '',
  key: 'transistors',
  asc: false,
}
const titles: Record<Group, string> = {
  vendor: headings.vendor,
  arch: headings.arch,
  category: headings.category,
}
const labels: Record<Group, Record<string, string>> = {
  vendor: vendorOptions,
  arch: Object.fromEntries(architectures.map((arch) => [arch, arch])),
  category: categories,
}
const valuesOf = (chip: Chip, group: Group): OptionIds[Group][] => {
  if (group === 'category') return chip.categories
  if (group === 'arch') return [chip.arch]
  // A console chip is listed under its chip vendor and under the console brand.
  return [chip.vendor, ...chip.cards.flatMap((g) => consoleBrandOf(g) ?? [])]
}
/** What is ticked in a group, whichever it is. */
const tickedIn = (view: Options, group: Group): OptionIds[Group][] => view[group]
// Options without a match stay in their place, faded.
const optionsOf = Object.fromEntries(
  groups.map((group) => {
    const used = new Set<string>(chipList.flatMap((chip) => valuesOf(chip, group)))
    return [group, Object.keys(labels[group]).filter((id) => used.has(id))]
  }),
) as Options
const index = chipList.map((chip) => ({
  chip,
  text: compactText(
    [
      chip.code,
      chip.arch,
      ...brandedNames(chip.vendor, vendorLabels[chip.vendor], chip.code),
      chip.spec.process?.value ?? '',
      ...chip.cards.flatMap((g) =>
        [g.name, modelName(g.name)].flatMap((name) =>
          brandedNames(chip.vendor, vendorLabels[chip.vendor], name),
        ),
      ),
    ].join(' '),
  ),
}))

export default function ChipAtlas({
  view = defaultView,
  setView,
  compact,
  t,
  nameOf,
  subtitle,
  show,
}: {
  view?: ChipView
  setView: Dispatch<SetStateAction<ChipView | undefined>>
  compact: boolean
  t: (s: string) => string
  nameOf: (g: ListedGPU) => string
  subtitle: (g: ListedGPU) => string
  show: (g: ListedGPU) => void
}) {
  const [open, expand] = useFilters(compact)
  const [chip, setChip] = useState<Chip | null>(null)
  const change = (next: Partial<ChipView>) => setView((prev = defaultView) => ({ ...prev, ...next }))
  const reset = () => setView((prev = defaultView) => ({ ...defaultView, key: prev.key, asc: prev.asc }))
  const query = compactText(view.query)
  const found = index.filter((row) => row.text.includes(query)).map((row) => row.chip)
  // Each facet counts matches under all other active filters.
  const matches = (c: Chip, skip?: Group) =>
    groups.every(
      (k) => k === skip || !view[k].length || valuesOf(c, k).some((id) => tickedIn(view, k).includes(id)),
    )
  const { key, asc } = view
  const rows = found
    .filter((c) => matches(c))
    .sort((a, b) => {
      const x = a.cells[key].value
      const y = b.cells[key].value
      return x == null ? Number(y != null) : y == null ? -1 : asc ? x - y : y - x
    })
  const list = useRef<HTMLElement>(null)
  const count = groups.reduce((n, k) => n + view[k].length, Number(!!query))
  const title = (k: SortKey) => chipFieldTitle(t, sortKeys[k], k)
  const detail = (c: Chip) =>
    vendorLabels[c.vendor] + ' · ' + t(c.arch) + ' · ' + t('显卡配置数') + ' ' + c.cards.length
  const shareKeys = [...new Set<SortKey>([key, 'transistors', 'die', 'shaders'])].slice(0, 3)
  const shareData = () => ({
    title: t(at(display.titles, sections.dies)),
    sections: [
      {
        labels: [t('GPU 核心'), ...shareKeys.map(title)],
        rows: rows.map((c) => ({
          id: c.code,
          name: c.code,
          detail: [t(c.arch), c.spec.process?.value].filter(Boolean).join(' · '),
          cells: shareKeys.map((k) => chipText(c.cells[k], t, k)),
        })),
      },
    ],
  })
  return (
    <div className="layout">
      <FilterPanel
        id="chip-filters"
        t={t}
        compact={compact}
        open={open}
        expand={expand}
        count={count}
        total={rows.length}
        reset={reset}
        placeholder={t('搜索核心代号或显卡型号')}
        query={view.query}
        search={(next) => change({ query: next })}
      >
        {groups.map((group) => {
          const selected = tickedIn(view, group)
          const total = (id: OptionIds[Group]) =>
            found.filter((c) => matches(c, group) && valuesOf(c, group).includes(id)).length
          const ids = optionsOf[group]
          const option = (id: OptionIds[Group]) => (
            <FilterOption
              key={id}
              label={t(labels[group][id] ?? id)}
              count={total(id)}
              checked={selected.includes(id)}
              pick={() => change({ [group]: flip(selected, id) })}
            />
          )
          return (
            <Facet
              t={t}
              key={group}
              title={t(titles[group])}
              picked={selected.map((id) => t(labels[group][id] ?? id))}
              folded={group === 'arch'}
            >
              {group === 'vendor' ? (
                <VendorOptions
                  t={t}
                  ids={optionsOf.vendor}
                  selected={view.vendor}
                  change={(vendor) => change({ vendor })}
                  count={total}
                  render={option}
                />
              ) : group === 'arch' ? (
                <OptionGroups
                  ids={optionsOf.arch}
                  selected={view.arch}
                  groupOf={vendorOfArch}
                  unfolded={view.vendor}
                  change={(arch) => change({ arch })}
                  count={total}
                  render={option}
                />
              ) : (
                ids.map(option)
              )}
            </Facet>
          )
        })}
      </FilterPanel>
      <article className="panel" ref={list}>
        <RowSlide list={list} rows={rows} />
        <Toolbar
          t={t}
          title={t('完整核心规格')}
          count={rows.length}
          filter={compact && { count, open: () => expand(true) }}
          asc={asc}
          sort={(next) => change({ asc: next })}
          build={shareData}
        />
        <Choices
          className="metrics chip-metrics"
          options={sortIds.map((id) => ({ id, label: t(sortKeys[id]) }))}
          value={key}
          pick={(next) => change({ key: next })}
        />
        <FilterBar
          t={t}
          picked={[
            ...groups.map((group) => ({
              group,
              title: t(titles[group]),
              labels: view[group].map((id) => t(labels[group][id] ?? id)),
              remove: (index?: number) =>
                change({ [group]: index === undefined ? [] : view[group].filter((_, i) => i !== index) }),
            })),
            {
              group: 'query',
              title: '',
              labels: [view.query.trim()].filter(Boolean),
              remove: () => change({ query: '' }),
            },
          ]}
        />
        {rows.length ? (
          <div className="chips">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('GPU 核心')}</TableHead>
                  <TableHead>{t(attributes.process)}</TableHead>
                  {sortIds.map((k) => (
                    <TableHead key={k} aria-sort={key === k ? (asc ? 'ascending' : 'descending') : undefined}>
                      {t(sortKeys[k])}
                      <small>{localUnit(t, chipUnit(k)).label}</small>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                <GradualRows
                  rest="tr"
                  rows={rows}
                  view={JSON.stringify(view)}
                  rowKey={(c) => c.code}
                  render={(c) => (
                    <TableRow>
                      <TableCell>
                        <button className="name" title={t('查看规格')} onClick={() => setChip(c)}>
                          <b>{c.code}</b>
                          <small>{detail(c)}</small>
                        </button>
                      </TableCell>
                      <TableCell data-label={t(attributes.process)}>{c.spec.process?.value ?? '—'}</TableCell>
                      {sortIds.map((k) => (
                        <TableCell key={k} data-label={title(k)} className={key === k ? 'sorted' : undefined}>
                          <ChipValue field={k} cell={c.cells[k]} t={t} />
                        </TableCell>
                      ))}
                    </TableRow>
                  )}
                />
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="empty">
            {t('没有匹配的 GPU 核心')}
            <br />
            <Button className="primary" onClick={reset}>
              {t('重置筛选')}
            </Button>
          </div>
        )}
        {rows.length > 0 && <div className="foot">{t('按完整核心记录，具体显卡可能只启用一部分')}</div>}
      </article>
      {chip && (
        <ChipDialog
          chip={chip}
          t={t}
          nameOf={nameOf}
          subtitle={subtitle}
          close={() => setChip(null)}
          show={(g) => {
            setChip(null)
            show(g)
          }}
        />
      )}
    </div>
  )
}
