import { wrapAfterDots } from '../lib/utils'
import { memo } from 'react'
import { Check, EyeOff, Plus } from 'lucide-react'
import { Button } from './ui/button'
import { TableCell, TableRow } from './ui/table'
import { openGpuDialog } from '../lib/pages'
import type { ListedGPU } from '../catalog/data'
import { barStyle, chipName, textsFor, useMeasure } from './gpuDisplay'

// Rows are memoized, so a dialog, the theme or one picked card does not redraw a long list.
// Every callback passed here has to be stable.
type RowActions = {
  picked: boolean
  // Four cards are picked, so no other card can join.
  full: boolean
  toggle: (g: ListedGPU) => void
  hide: (id: string) => void
}
function Actions({
  g,
  english,
  picked,
  full,
  toggle,
  hide,
}: { g: ListedGPU; english: boolean } & RowActions) {
  const { t, nameOf } = textsFor(english)
  return (
    <div className="row-actions">
      <Button
        variant="outline"
        size="icon"
        disabled={full && !picked}
        title={t(picked ? '移出对比' : full ? '最多对比 4 款显卡' : '加入对比')}
        aria-label={nameOf(g) + ' ' + t('对比')}
        aria-pressed={picked}
        className={'add ' + (picked ? 'active' : '')}
        onClick={() => toggle(g)}
      >
        {picked ? <Check /> : <Plus />}
      </Button>
      <Button
        variant="outline"
        size="icon"
        title={t('隐藏')}
        aria-label={t('隐藏') + ' ' + nameOf(g)}
        className="add hide-btn"
        onClick={() => hide(g.id)}
      >
        <EyeOff />
      </Button>
    </div>
  )
}

type Common = { g: ListedGPU; english: boolean; show: (g: ListedGPU) => void }
function Name({ g, english, show }: Common) {
  const { nameOf, subtitle } = textsFor(english)
  return (
    <button className="name" title={nameOf(g) + ' · ' + subtitle(g)} onClick={() => show(g)}>
      <b>{nameOf(g)}</b>
      <small>{wrapAfterDots(subtitle(g))}</small>
    </button>
  )
}

// A blank value explains itself in the tooltip. The reason is part of the details, so it is fetched on hover.
function Value({ g, metric, t }: { g: ListedGPU; metric: string; t: (text: string) => string }) {
  const { fmt } = useMeasure()
  if (g.values[metric] != null) return fmt(g, metric)
  const explain = async (target: HTMLElement) => {
    if (target.title) return
    const { blankReason } = await openGpuDialog()
    target.title = t(blankReason(g, metric))
  }
  return (
    <span onPointerEnter={(e) => void explain(e.currentTarget).catch(() => {})}>{t(fmt(g, metric))}</span>
  )
}

export function MetricBar({ g, english, show, metric, top }: Common & { metric: string; top: number }) {
  const { t, nameOf } = textsFor(english)
  const { fmt, metricTitle } = useMeasure()
  const value = g.values[metric]
  return (
    <button
      onClick={() => show(g)}
      className="chart"
      aria-label={nameOf(g) + ' ' + metricTitle(t, metric) + ' ' + t(fmt(g, metric))}
    >
      {/* Each metric has a bar of its own, which grows when it appears. */}
      {value != null && <i key={metric} className={g.category} style={barStyle(value / top)} />}
      <strong>
        <Value g={g} metric={metric} t={t} />
      </strong>
    </button>
  )
}

export const RankingRow = memo(function RankingRow({
  rank,
  metric,
  top,
  picked,
  full,
  toggle,
  hide,
  ...common
}: Common & RowActions & { rank: string; metric: string; top: number }) {
  const { g, english } = common
  return (
    <div className="row item ranking-row">
      <div className="rank">{rank}</div>
      <Name {...common} />
      <MetricBar {...common} metric={metric} top={top} />
      <Actions {...{ g, english, picked, full, toggle, hide }} />
    </div>
  )
})

// `specs` is a comma-separated list, because a new array would defeat the memo.
export const SpecRow = memo(function SpecRow({
  specs,
  picked,
  full,
  toggle,
  hide,
  ...common
}: Common & RowActions & { specs: string }) {
  const { g, english } = common
  const { t } = textsFor(english)
  const { metricTitle } = useMeasure()
  return (
    <TableRow>
      <TableCell>
        <Name {...common} />
      </TableCell>
      <TableCell data-label={t('核心代号')}>{chipName(g)}</TableCell>
      {specs.split(',').map((k) => (
        <TableCell key={k} data-label={metricTitle(t, k)}>
          <Value g={g} metric={k} t={t} />
        </TableCell>
      ))}
      <TableCell>
        <Actions {...{ g, english, picked, full, toggle, hide }} />
      </TableCell>
    </TableRow>
  )
})
