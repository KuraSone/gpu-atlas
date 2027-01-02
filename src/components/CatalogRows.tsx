import type { Metric } from '../catalog/fields'
import { cn, wrapAfterDots } from '../lib/utils'
import { memo, type MouseEvent } from 'react'
import { Check } from 'lucide-react'
import { Tick } from './ui/checkbox'
import { TableCell, TableRow } from './ui/table'
import { openGpuDialog } from '../lib/pages'
import type { ListedGPU } from '../catalog/data'
import Bar from './Bar'
import { chipName, textsFor, useMeasure } from './gpuDisplay'

// Rows are memoized, so a dialog, the theme or one picked card does not redraw a long list.
// `show` has to be stable.
type Picked = { picked: boolean; ticked: boolean | undefined }

// A click anywhere in a row opens the card, unless it ends a selection of text there.
export const openRow = (open: () => void) => (e: MouseEvent) => {
  const selected = getSelection()
  if (String(selected) && selected!.containsNode(e.currentTarget as Node, true)) return
  if (!(e.target as Element).closest('button')) open()
}

export const InComparison = ({ t }: { t: (text: string) => string }) => (
  <Check className="in-comparison" role="img" aria-label={t('已加入对比')} />
)

type Common = { g: ListedGPU; english: boolean; show: (g: ListedGPU) => void }
type Named = Common & Picked & { detail: string }
function Name({ g, detail, english, show, picked, ticked }: Named) {
  const { t, nameOf, subtitle } = textsFor(english)
  const about = subtitle({ detail })
  return (
    <button className="name" title={nameOf(g) + ' · ' + about} aria-pressed={ticked} onClick={() => show(g)}>
      <b>
        {nameOf(g)}
        {picked && <InComparison t={t} />}
      </b>
      <small>{wrapAfterDots(about)}</small>
    </button>
  )
}

// A blank value explains itself in the tooltip. The reason is part of the details, so it is fetched on hover.
function Value({ g, metric, t }: { g: ListedGPU; metric: Metric; t: (text: string) => string }) {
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

export function MetricBar({ g, english, show, metric, top }: Common & { metric: Metric; top: number }) {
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
      {value != null && <Bar key={metric} tone={g.category} ratio={value / top} />}
      <strong>
        <Value g={g} metric={metric} t={t} />
      </strong>
    </button>
  )
}

/** While cards are ticked, the box takes the place of the rank. */
export function Rank({ rank, ticked }: { rank: string; ticked: boolean | undefined }) {
  return <div className="rank">{ticked === undefined ? rank : <Tick on={ticked} />}</div>
}

export const RankingRow = memo(function RankingRow({
  rank,
  metric,
  top,
  ...common
}: Named & { rank: string; metric: Metric; top: number }) {
  const { g, show, ticked } = common
  return (
    <div className={cn('row item ranking-row opens', ticked && 'ticked')} onClick={openRow(() => show(g))}>
      <Rank rank={rank} ticked={ticked} />
      <Name {...common} />
      <MetricBar {...common} metric={metric} top={top} />
    </div>
  )
})

// `specs` is a comma-separated list, because a new array would defeat the memo.
export const SpecRow = memo(function SpecRow({ specs, ...common }: Named & { specs: string }) {
  const { g, english, show, ticked } = common
  const { t } = textsFor(english)
  const { metricTitle } = useMeasure()
  return (
    <TableRow className={cn('opens', ticked && 'ticked')} onClick={openRow(() => show(g))}>
      <TableCell>
        {ticked !== undefined && <Tick on={ticked} />}
        <Name {...common} />
      </TableCell>
      <TableCell data-label={t('核心代号')}>{chipName(g)}</TableCell>
      {(specs.split(',') as Metric[]).map((k) => (
        <TableCell key={k} data-label={metricTitle(t, k)}>
          <Value g={g} metric={k} t={t} />
        </TableCell>
      ))}
    </TableRow>
  )
})
