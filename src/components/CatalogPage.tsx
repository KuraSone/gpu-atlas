import { at } from '../lib/at'
import { useCallback, useMemo } from 'react'
import display from '../../data/catalog/display.json'
import { specColumns } from '../catalog/fields'
import { categories, gpus, type ListedGPU } from '../catalog/data'
import { groups, headings, matchesOption, options } from '../catalog/filters'
import { countedIn } from '../catalog/formats'
import { sections, type Page } from '../catalog/sections'
import type { Row } from '../catalog/sameFigure'
import type { useCatalog } from '../catalog/useCatalog'
import CatalogFilters from './CatalogFilters'
import { catalogImage } from './catalogImage'
import { RankingRow, SpecRow } from './CatalogRows'
import Choices from './Choices'
import UnitChoice, { type PickUnit } from './UnitChoice'
import FullscreenLadder from './FullscreenLadder'
import LadderFrame, { type ListPageProps } from './LadderFrame'
import GradualRows from './GradualRows'
import MetricInfo from './MetricInfo'
import { ranksOf } from '../lib/ranks'
import { defaultMetric, metrics, textsFor, useMeasure, valueRoom, visibleKeys } from './gpuDisplay'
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

type Labels = Partial<Record<string, string>>
/** The compute ladder and the library: two views of one catalog. */
export default function CatalogPage({
  page,
  catalog,
  english,
  englishRow,
  compact,
  show,
  picked,
  compareCards,
  fullscreen,
  toggleFullscreen,
  pickUnit,
  setBase,
}: ListPageProps & {
  page: Page
  catalog: ReturnType<typeof useCatalog>
  englishRow: (index: number) => boolean
  pickUnit: PickUnit
  setBase: (g?: ListedGPU) => void
}) {
  const ranking = page === sections.compute
  const { rows, rowId, allRows, choice, chosen, max, metric, setMetric, asc } = catalog
  const { shown, selection, tick } = choice
  const { t, nameOf, subtitle } = textsFor(english)
  const measure = useMeasure()
  const { fmt, metricTitle, unitOf, amount, isRelative, base } = measure
  const relative = isRelative(metric)
  const baseLabel = relative && nameOf(base!) + ' = 100%'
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
  const metricName = t(metrics[metric])
  const about = { metric, name: metricName, hint, t }
  const view = JSON.stringify([page, metric, asc, catalog.filters])
  const figure = (g: ListedGPU) => g.values[metric] ?? 0
  const rankOf = ranksOf(rows.map(({ g }) => figure(g)))
  const ranked = rows.map((row) => ({ ...row, rank: rankOf(figure(row.g)) }))
  const specs = Array.from(new Set([metric, ...specColumns, defaultMetric])).slice(0, 3)
  const listed = new Set((shown.mode === 'only' ? rows : chosen).map(({ g }) => rowId(g)))
  const chosenItems = chosen.map(({ g }) => ({
    id: rowId(g),
    label: nameOf(g),
    absent: !listed.has(rowId(g)),
  }))
  const baseChip = base && {
    name: nameOf(base),
    detail: subtitle(base),
    missing: !relative,
    clear: () => setBase(),
  }
  const { ids } = selection
  const tickCard = useCallback((g: ListedGPU) => tick(g.id), [tick])
  const rowProps = ({ g, cards, detail }: Row, index: number) => ({
    g,
    detail,
    english: englishRow(index),
    show: ids ? tickCard : show,
    ticked: ids?.has(rowId(g)),
    picked: cards.some((g) => picked.includes(g)),
  })
  // Ticked cards count even when a filter leaves them out now.
  const shareTicked = (ids: string[]) => {
    const rows = catalog.rowsOf(ids)
    const max = Math.max(0, ...rows.map(({ g }) => figure(g)))
    const title = t(at(display.titles, page))
    return catalogImage({ rows, max, ranking, title, metric, baseLabel, specs, english, measure })
  }
  if (fullscreen)
    return (
      <FullscreenLadder
        {...fullscreen}
        title={t(metrics[metric])}
        unit={baseLabel || unitOf(metric)}
        explain={<MetricInfo {...about} aria-label={metricName + ' · ' + t('说明')} />}
        items={ranked.map(({ g, detail, rank }) => ({
          id: g.id,
          rank,
          name: nameOf(g),
          detail: subtitle({ detail }),
          value: t(fmt(g, metric)),
          ratio: max > 0 ? figure(g) / max : 0,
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
  const library = (
    <div className="specs">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t(display.model)}</TableHead>
            <TableHead>{t('核心代号')}</TableHead>
            {specs.map((k) => (
              <TableHead key={k}>
                {k === metric ? <MetricInfo {...about}>{metricTitle(t, k)}</MetricInfo> : metricTitle(t, k)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          <GradualRows
            rest="tr"
            rows={rows}
            view={view}
            rowKey={({ g }) => g.id}
            render={(row, index) => <SpecRow {...rowProps(row, index)} specs={specs.join()} />}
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
          {metricName} ({unitOf(metric)})
        </MetricInfo>
      </div>
      <GradualRows
        rest="div"
        rows={ranked}
        view={view}
        rowKey={({ g }) => g.id}
        render={(row, index) => (
          <RankingRow {...rowProps(row, index)} rank={row.rank} metric={metric} top={max} />
        )}
      />
    </>
  )
  const conditions = [
    ...groups.map((group) => ({
      group,
      title: t(headings[group]),
      labels: (catalog.filters[group] as string[]).map((id) => t((options[group] as Labels)[id] ?? id)),
      remove: (index?: number) => catalog.clear(group, index),
    })),
    {
      group: 'query',
      title: '',
      labels: [catalog.filters.query.trim()].filter(Boolean),
      remove: () => catalog.search(''),
    },
  ]
  return (
    <LadderFrame
      t={t}
      title={t(ranking ? '算力排名' : '硬件规格')}
      digits={ranking ? 3 : 4}
      filters={<CatalogFilters catalog={catalog} t={t} compact={compact} />}
      openFilters={compact && (() => catalog.expandFilters(true))}
      asc={asc}
      sort={catalog.sort}
      onFullscreen={ranking ? toggleFullscreen : undefined}
      tools={<UnitChoice shown={ranking ? [metric] : specs} t={t} pick={pickUnit} />}
      tabs={
        <Choices
          className="metrics"
          options={visibleKeys.map((id) => ({ id, label: t(metrics[id]) }))}
          value={metric}
          pick={setMetric}
        />
      }
      style={
        ranking
          ? valueRoom(rows.map(({ g }) => ({ value: t(fmt(g, metric)), ratio: figure(g) / max })))
          : undefined
      }
      conditions={conditions}
      base={ranking ? baseChip : undefined}
      rows={rows}
      listed={rows.map(({ g }) => rowId(g))}
      choice={choice}
      chosen={chosenItems}
      found={allRows.length > 0}
      none={{
        text: catalog.hasMatches ? '所选配置暂无该指标数据，可切换指标或查看规格库' : '没有匹配的显卡',
        label: ranking ? '恢复默认排名' : '重置筛选',
        reset: () => {
          catalog.reset()
          if (ranking) catalog.resetRanking()
        },
      }}
      comparable={(ids) => catalog.rowsOf(ids).map(({ g }) => g)}
      compare={compareCards}
      share={shareTicked}
    >
      {ranking ? ladder : library}
      <div className="foot">{t(ranking ? '仅列出有该指标数据的配置' : '— 暂无数据')}</div>
    </LadderFrame>
  )
}
