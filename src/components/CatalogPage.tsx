import { at } from '../lib/at'
import { useMemo, useRef } from 'react'
import { Info } from 'lucide-react'
import display from '../../data/catalog/display.json'
import { categories, gpus, type ListedGPU } from '../catalog/data'
import { groups, headings, matchesOption, options } from '../catalog/filters'
import { inComputeLadder } from '../catalog/ladders'
import { countedIn } from '../catalog/formats'
import { sections } from '../catalog/sections'
import type { useCatalog } from '../catalog/useCatalog'
import { maxPicked } from '../catalog/usePicked'
import type { ShareData } from '../lib/shareImage'
import { RowSlide } from '../lib/motion'
import CatalogFilters from './CatalogFilters'
import { RankingRow, SpecRow } from './CatalogRows'
import Choices from './Choices'
import UnitChoice, { type PickUnit } from './UnitChoice'
import FilterBar from './FilterBar'
import FullscreenLadder, { type Stage } from './FullscreenLadder'
import GradualRows from './GradualRows'
import MetricInfo from './MetricInfo'
import { chipName, defaultMetric, metrics, textsFor, useMeasure } from './gpuDisplay'
import { NoneShown, ShownBar } from './ShownBar'
import Toolbar from './Toolbar'
import { Button } from './ui/button'
import { Table, TableBody, TableHead, TableHeader, TableRow } from './ui/table'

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
  toggle,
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
  toggle: (g: ListedGPU) => void
  compact: boolean
  filtersOpen: boolean
  expandFilters: (open: boolean) => void
  fullscreen?: Stage
  toggleFullscreen: () => void
  pickUnit: PickUnit
  setBase: (g?: ListedGPU) => void
}) {
  const ranking = page === sections.compute
  const { rows, allRows, shown, chosen, hide, max, hasMatches, reset } = catalog
  const { t, nameOf, subtitle } = textsFor(english)
  const { fmt, metricTitle, unitOf, amount, isRelative, base } = useMeasure()
  const relative = isRelative(metric)
  const baseLabel = relative && nameOf(base!) + ' = 100%'
  const list = useRef<HTMLElement>(null)
  const { vendor } = catalog.filters
  const counted = useMemo(() => {
    const cards = gpus.filter((g) => !vendor.length || vendor.some((id) => matchesOption(g, 'vendor', id)))
    return Object.fromEntries(Object.keys(metrics).map((k) => [k, countedIn(cards, k)]))
  }, [vendor])
  const hint = (k: string) => {
    const format = counted[k]
    if (!format) return undefined
    const text = format.vector
      ? '<1> 向量运算'
      : format.accumulators.length
        ? '稠密 <1> · <2> 累加'
        : '稠密 <1> · 累加类型未公布'
    const partly = format.open && (format.vector || format.accumulators.length)
    return (
      t(text).replace('<1>', format.input).replace('<2>', format.accumulators.join(' / ')) +
      (partly ? t('（部分未公布）') : '')
    )
  }
  const metricName = t(at(metrics, metric))
  const about = { metric, name: metricName, hint: hint(metric), t }
  const view = JSON.stringify([page, metric, asc, catalog.filters])
  const ranked = rows.map((g, i) => ({ g, rank: String(i + 1).padStart(2, '0') }))
  const specs = Array.from(new Set([metric, ...display.specColumns, defaultMetric])).slice(0, 3)
  const listed = new Set(shown.only ? rows : chosen)
  const chosenItems = chosen.map((g) => ({ id: g.id, label: nameOf(g), absent: !listed.has(g) }))
  // Cards chosen earlier stay on the checklist when the filters or the metric leave them out.
  const choice = {
    shown,
    apply: catalog.apply,
    cards: () =>
      [...allRows, ...chosen.filter((g) => shown.only && !listed.has(g))].map((g) => ({
        id: g.id,
        name: nameOf(g),
        detail: subtitle(g),
        value: t(fmt(g, metric)),
      })),
  }
  const baseChoice = {
    current: base && { id: base.id, name: nameOf(base), detail: subtitle(base), missing: !relative },
    cards: () =>
      gpus
        .filter((g) => inComputeLadder(g) && g.values[metric])
        .sort((a, b) => b.values[metric]! - a.values[metric]!)
        .map((g) => ({ id: g.id, name: nameOf(g), detail: subtitle(g), value: t(fmt(g, metric)) })),
    pick: (id: string) => setBase(gpus.find((g) => g.id === id)),
    clear: () => setBase(),
  }
  const rowProps = (g: ListedGPU, index: number) => ({
    g,
    english: englishRow(index),
    show,
    toggle,
    hide,
    picked: picked.includes(g),
    full: picked.length >= maxPicked,
  })
  const shareLadder = (): ShareData => ({
    title,
    groups: Object.fromEntries(Object.entries(categories).map(([id, label]) => [id, t(label)])),
    sections: [
      {
        labels: [t(display.model), baseLabel ? `${metricName} (${baseLabel})` : metricTitle(t, metric)],
        rows: ranked.map(({ g, rank }) => ({
          id: g.id,
          name: nameOf(g),
          detail: subtitle(g),
          cells: [t(fmt(g, metric))],
          color: g.category,
          rank,
          ratio: g.values[metric] != null && max > 0 ? g.values[metric] / max : undefined,
        })),
      },
    ],
  })
  const shareLibrary = (): ShareData => ({
    title,
    sections: [
      {
        labels: [t(display.model), ...specs.map((k) => metricTitle(t, k))],
        rows: rows.map((g) => ({
          id: g.id,
          name: nameOf(g),
          detail: chipName(g) + ' · ' + subtitle(g),
          cells: specs.map((k) => t(fmt(g, k))),
        })),
      },
    ],
  })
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
              <TableHead key={k}>{metricTitle(t, k)}</TableHead>
            ))}
            <TableHead>{t('操作')}</TableHead>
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
        <MetricInfo {...about} title={about.hint}>
          {metricName} ({unitOf(metric)}) <Info />
        </MetricInfo>
        <span>{t('操作')}</span>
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
      <article className="panel" ref={list}>
        <RowSlide list={list} rows={rows} />
        <Toolbar
          t={t}
          title={t(ranking ? '算力排名' : '硬件规格')}
          count={rows.length}
          filter={compact && { count: catalog.filterCount, open: () => expandFilters(true) }}
          digits={ranking ? 3 : 4}
          asc={asc}
          sort={sort}
          choice={choice}
          build={ranking ? shareLadder : shareLibrary}
          onFullscreen={ranking ? toggleFullscreen : undefined}
        >
          <UnitChoice shown={ranking ? [metric] : specs} t={t} pick={pickUnit} />
        </Toolbar>
        <Choices
          className="metrics"
          options={Object.entries(metrics).map(([id, label]) => ({ id, label: t(label), title: hint(id) }))}
          value={metric}
          pick={setMetric}
        />
        <FilterBar
          t={t}
          {...(ranking && { base: baseChoice })}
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
    </div>
  )
}
