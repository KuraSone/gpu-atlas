import { wrapAfterDots } from '../lib/utils'
import { memo, type MouseEvent } from 'react'
import { Check } from 'lucide-react'
import { TableCell, TableRow } from './ui/table'
import { openGpuDialog } from '../lib/pages'
import type { ListedGPU } from '../catalog/data'
import { barStyle, chipName, textsFor, useMeasure } from './gpuDisplay'

// Rows are memoized, so a dialog, the theme or one picked card does not redraw a long list.
// `show` has to be stable.
type Picked = { picked: boolean }

// A click anywhere in a row opens the card, unless it ends a selection of text.
export const openRow = (open: () => void) => (e: MouseEvent) => {
  if (!(e.target as Element).closest('button') && !String(getSelection())) open()
}

type Common = { g: ListedGPU; english: boolean; show: (g: ListedGPU) => void }
function Name({ g, english, show, picked }: Common & Picked) {
  const { t, nameOf, subtitle } = textsFor(english)
  return (
    <button className="name" title={nameOf(g) + ' · ' + subtitle(g)} onClick={() => show(g)}>
      <b>
        {nameOf(g)}
        {picked && <Check className="in-comparison" role="img" aria-label={t('已加入对比')} />}
      </b>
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
  ...common
}: Common & Picked & { rank: string; metric: string; top: number }) {
  const { g, show } = common
  return (
    <div className="row item ranking-row opens" onClick={openRow(() => show(g))}>
      <div className="rank">{rank}</div>
      <Name {...common} />
      <MetricBar {...common} metric={metric} top={top} />
    </div>
  )
})

// `specs` is a comma-separated list, because a new array would defeat the memo.
export const SpecRow = memo(function SpecRow({ specs, ...common }: Common & Picked & { specs: string }) {
  const { g, english, show } = common
  const { t } = textsFor(english)
  const { metricTitle } = useMeasure()
  return (
    <TableRow className="opens" onClick={openRow(() => show(g))}>
      <TableCell>
        <Name {...common} />
      </TableCell>
      <TableCell data-label={t('核心代号')}>{chipName(g)}</TableCell>
      {specs.split(',').map((k) => (
        <TableCell key={k} data-label={metricTitle(t, k)}>
          <Value g={g} metric={k} t={t} />
        </TableCell>
      ))}
    </TableRow>
  )
})
