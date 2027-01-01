import { at } from '../lib/at'
import { useCallback, useMemo, useRef } from 'react'
import { Info } from 'lucide-react'
import display from '../../data/catalog/display.json'
import { categories, gpus, type ListedGPU } from '../catalog/data'
import { groups, headings, matchesOption, options } from '../catalog/filters'
import { countedIn } from '../catalog/formats'
import { sections } from '../catalog/sections'
import { cardsOf, type useCatalog } from '../catalog/useCatalog'
import { RowSlide } from '../lib/motion'
import { cn } from '../lib/utils'
import CatalogFilters from './CatalogFilters'
import { catalogImage } from './catalogImage'
import { RankingRow, SpecRow } from './CatalogRows'
import Choices from './Choices'
import UnitChoice, { type PickUnit } from './UnitChoice'
import FilterBar from './FilterBar'
import FullscreenLadder, { type Stage } from './FullscreenLadder'
import GradualRows from './GradualRows'
import MetricInfo from './MetricInfo'
import { defaultMetric, metrics, textsFor, useMeasure, valueRoom } from './gpuDisplay'
import SelectBar from './SelectBar'
import { NoneShown, ShownBar } from './ShownBar'
import Toolbar from './Toolbar'
import { Button } from './ui/button'
import { Table, TableBody, TableHead, TableHeader, TableRow } from './ui/table'

function hintOf(format: NonNullable<ReturnType<typeof countedIn>>, t: (text: string) => string) {
  const { input, vector, accumulators, open } = format
  const text = vector
    ? '<1> 向量运算'
    : accumulators.length
      ? '稠密 <1> · <2> 累加'
      : '稠密 <1> · 累加类型未公布'
  const partly = open && (vector || accumulators.length)
  return (
    t(text).replace('<1>', input).replace('<2>', accumulators.join(' / ')) +
    (partly ? t('（部分未公布）') : '')
  )
}

/** The compute ladder and the library: two views of one catalog. */
export default function CatalogPage({
  page,
  catalog,
  title,
  metric,
  setMetric,
  asc,
  sort,
  english,
  englishRow,
  show,
  picked,
  compareCards,
  compact,
  filtersOpen,
  expandFilters,
  fullscreen,
  toggleFullscreen,
  pickUnit,
  setBase,
}: {
  page: number
  catalog: ReturnType<typeof useCatalog>
  title: string
  metric: string
  setMetric: (metric: string) => void
  asc: boolean
  sort: (asc: boolean) => void
  english: boolean
  englishRow: (index: number) => boolean
  show: (target: ListedGPU) => void
  picked: ListedGPU[]
  compareCards: (cards: ListedGPU[]) => void
  compact: boolean
  filtersOpen: boolean
  expandFilters: (open: boolean) => void
  fullscreen?: Stage
  toggleFullscreen: () => void
  pickUnit: PickUnit
  setBase: (g?: ListedGPU) => void
}) {
  const ranking = page === sections.compute
  const { rows, allRows, shown, selection, chosen, max, hasMatches, reset } = catalog
  const { t, nameOf, subtitle } = textsFor(english)
  const measure = useMeasure()
  const { fmt, metricTitle, unitOf, amount, isRelative, base } = measure
  const relative = isRelative(metric)
  const baseLabel = relative && nameOf(base!) + ' = 100%'
  const list = useRef<HTMLElement>(null)
  const { vendor } = catalog.filters
  // What the figures of the metric count, for the cards of the picked vendors.
  const format = useMemo(
    () =>
      countedIn(
        gpus.filter((g) => !vendor.length || vendor.some((id) => matchesOption(g, 'vendor', id))),
        metric,
      ),
    [vendor, metric],
  )
  const hint = format && hintOf(format, t)
  const metricName = t(at(metrics, metric))
  const about = { metric, name: metricName, hint, t }
  const view = JSON.stringify([page, metric, asc, catalog.filters])
  const ranked = rows.map((g, i) => ({ g, rank: String(i + 1).padStart(2, '0') }))
  const specs = Array.from(new Set([metric, ...display.specColumns, defaultMetric])).slice(0, 3)
  const listed = new Set(shown.only ? rows : chosen)
  const chosenItems = chosen.map((g) => ({ id: g.id, label: nameOf(g), absent: !listed.has(g) }))
  const baseChip = base && {
    name: nameOf(base),
    detail: subtitle(base),
    missing: !relative,
    clear: () => setBase(),
  }
  const { ids, toggle } = selection
  const limited = shown.ids.length > 0
  const { hide } = catalog
  // A limited list follows every tick at once.
  const tick = useCallback((g: ListedGPU) => (limited ? hide : toggle)(g.id), [limited, hide, toggle])
  const rowProps = (g: ListedGPU, index: number) => ({
    g,
    english: englishRow(index),
    show: ids ? tick : show,
    ticked: ids?.has(g.id),
    picked: picked.includes(g),
  })
  // Ticked cards count even when a filter leaves them out now.
  const shareTicked = (ids: string[]) => {
    const rows = catalog.inOrder(cardsOf(ids))
    const max = Math.max(0, ...rows.map((g) => g.values[metric] ?? 0))
    return catalogImage({ rows, max, ranking, title, metric, baseLabel, specs, english, measure })
  }
  if (fullscreen)
    return (
      <FullscreenLadder
        {...fullscreen}
        title={t(at(metrics, metric))}
        unit={baseLabel || unitOf(metric)}
        explain={
          <MetricInfo {...about} aria-label={metricName + ' · ' + t('说明')}>
            <Info />
          </MetricInfo>
        }
        items={ranked.map(({ g, rank }) => ({
          id: g.id,
          rank,
          name: nameOf(g),
          detail: subtitle(g),
          value: t(fmt(g, metric)),
          ratio: max > 0 ? (g.values[metric] ?? 0) / max : 0,
          group: g.category,
          onClick: () => show(g),
        }))}
        top={amount(metric, max)}
        percent={relative}
        view={view}
        groups={categories}
        t={t}
      />
    )
  const empty = allRows.length ? (
    <NoneShown only={shown.only} t={t} clear={catalog.showAll} />
  ) : (
    <>
      {t(hasMatches ? '所选配置暂无该指标数据，可切换指标或查看规格库' : '没有匹配的显卡')}
      <br />
      <Button
        className="primary"
        onClick={() => {
          reset()
          if (ranking) {
            setMetric(defaultMetric)
            sort(false)
          }
        }}
      >
        {t(ranking ? '恢复默认排名' : '重置筛选')}
      </Button>
    </>
  )
  const library = (
    <div className="specs">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t(display.model)}</TableHead>
            <TableHead>{t('核心代号')}</TableHead>
            {specs.map((k) => (
              <TableHead key={k}>
                {k === metric ? (
                  <MetricInfo {...about}>
                    {metricTitle(t, k)} <Info />
                  </MetricInfo>
                ) : (
                  metricTitle(t, k)
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          <GradualRows
            rest="tr"
            rows={rows}
            view={view}
            rowKey={(g) => g.id}
            render={(g, index) => <SpecRow {...rowProps(g, index)} specs={specs.join()} />}
          />
        </TableBody>
      </Table>
    </div>
  )
  const ladder = (
    <>
      <div className="row headings">
        <span>{t('排名')}</span>
        <span>{t(display.model)}</span>
        <MetricInfo {...about}>
          {metricName} ({unitOf(metric)}) <Info />
        </MetricInfo>
      </div>
      <GradualRows
        rest="div"
        rows={ranked}
        view={view}
        rowKey={({ g }) => g.id}
        render={({ g, rank }, index) => (
          <RankingRow {...rowProps(g, index)} rank={rank} metric={metric} top={max} />
        )}
      />
    </>
  )
  return (
    <div className="layout">
      <CatalogFilters catalog={catalog} t={t} compact={compact} open={filtersOpen} expand={expandFilters} />
      <article
        className={cn('panel', ids && 'selecting')}
        ref={list}
        style={
          ranking
            ? valueRoom(rows.map((g) => ({ value: t(fmt(g, metric)), ratio: (g.values[metric] ?? 0) / max })))
            : undefined
        }
      >
        <RowSlide list={list} rows={rows} />
        <Toolbar
          t={t}
          title={t(ranking ? '算力排名' : '硬件规格')}
          count={rows.length}
          filter={compact && { count: catalog.filterCount, open: () => expandFilters(true) }}
          digits={ranking ? 3 : 4}
          asc={asc}
          sort={sort}
          selection={selection}
          onFullscreen={ranking ? toggleFullscreen : undefined}
        >
          <UnitChoice shown={ranking ? [metric] : specs} t={t} pick={pickUnit} />
        </Toolbar>
        <Choices
          className="metrics"
          options={Object.entries(metrics).map(([id, label]) => ({ id, label: t(label) }))}
          value={metric}
          pick={setMetric}
        />
        <FilterBar
          t={t}
          base={ranking ? baseChip : undefined}
          picked={[
            ...groups.map((group) => ({
              group,
              title: t(headings[group]),
              labels: catalog.filters[group].map((id) => t(options[group][id] ?? id)),
              remove: (index?: number) => catalog.clear(group, index),
            })),
            {
              group: 'query',
              title: '',
              labels: [catalog.filters.query.trim()].filter(Boolean),
              remove: () => catalog.search(''),
            },
          ]}
        />
        <ShownBar
          only={shown.only}
          items={chosenItems}
          t={t}
          remove={catalog.remove}
          clear={catalog.showAll}
        />
        {rows.length ? (
          <>
            {ranking ? ladder : library}
            <div className="foot">{t(ranking ? '仅列出有该指标数据的配置' : '— 暂无数据')}</div>
          </>
        ) : (
          <div className="empty">{empty}</div>
        )}
      </article>
      <SelectBar
        selection={selection}
        shown={shown}
        listed={rows.map((g) => g.id)}
        apply={catalog.apply}
        comparable={cardsOf}
        compare={compareCards}
        share={shareTicked}
        t={t}
      />
    </div>
  )
}
