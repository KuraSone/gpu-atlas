import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BarChart3, Rows3, X } from 'lucide-react'
import { load, save } from '../lib/stored'
import Bar from './Bar'
import Choices from './Choices'
import { Button } from './ui/button'
import GradualRows from './GradualRows'
import { barStyle, formatCount, formatPercent, valueRoom } from './gpuDisplay'

/** One row of a ladder, as both of its views show it. */
export type Item = {
  id: string
  rank: string
  name: string
  detail: string
  value: string
  // The bar length, from 0 to 1.
  ratio: number
  // A category or brand. It names the colour class and an entry of `groups`.
  group: string
  onClick?: () => void
}

// Three to six round steps between zero and the longest bar.
function ticksUpTo(top: number) {
  const size = 10 ** Math.floor(Math.log10(top))
  const step = size * [0.2, 0.25, 0.5, 1, 2].find((n) => top / (size * n) <= 6)!
  return Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step)
}

function Entry({ item, horizontal }: { item: Item; horizontal: boolean }) {
  const { rank, name, detail, value, ratio, group, onClick } = item
  const bar = (
    <span className="fs-bar">
      <Bar tone={group} ratio={ratio} />
      <strong>{value}</strong>
    </span>
  )
  const label = (
    <span className="fs-label">
      <b>{name}</b>
      {/* A column is narrow, so each part of the description gets its own line. */}
      {horizontal ? (
        detail
          .split(' · ')
          .slice(0, 3)
          .map((part) => <small key={part}>{part}</small>)
      ) : (
        <small>{detail}</small>
      )}
    </span>
  )
  const position = <span className={'fs-rank' + (Number(rank) <= 3 ? ' leading' : '')}>{rank}</span>
  const body = horizontal ? (
    <>
      {bar}
      <span className="fs-meta">
        {position}
        {label}
      </span>
    </>
  ) : (
    <>
      {position}
      {label}
      {bar}
    </>
  )
  const title = [name, detail].filter(Boolean).join(' · ')
  return onClick ? (
    <button type="button" className="fs-entry" title={title} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="fs-entry" title={title}>
      {body}
    </div>
  )
}

const widths = { narrow: '窄', medium: '中', wide: '宽' }
type Width = keyof typeof widths
function savedWidth(): Width {
  const saved = load('visits', 'width')
  return typeof saved === 'string' && Object.hasOwn(widths, saved) ? (saved as Width) : 'medium'
}

export type Stage = {
  horizontal: boolean
  setHorizontal: (horizontal: boolean) => void
  exit: () => void
}

export default function FullscreenLadder({
  title,
  unit,
  items,
  top,
  percent,
  view,
  groups,
  t,
  explain,
  horizontal,
  setHorizontal,
  exit,
}: Stage & {
  title: string
  unit: string
  items: Item[]
  /** The figure of the longest bar, as it is shown. */
  top: number
  percent: boolean
  view: string
  groups: Record<string, string>
  t: (text: string) => string
  /** The button that explains the metric. */
  explain?: ReactNode
}) {
  const [width, setWidth] = useState(savedWidth)
  useEffect(() => save('visits', 'width', width), [width])
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = scroller.current
    if (!el || !horizontal) return
    // A mouse wheel moves the columns sideways.
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      e.preventDefault()
      el.scrollLeft += e.deltaY
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [horizontal])
  const present = Object.keys(groups).filter((id) => items.some((item) => item.group === id))
  return (
    <section className={'fs ' + (horizontal ? 'fs-columns' : 'fs-rows ' + width)} aria-label={title}>
      <header className="fs-head">
        <h2>
          {title}
          <small>{unit}</small>
          {explain}
        </h2>
        {present.length > 1 && (
          <ul className="fs-legend">
            {present.map((id) => (
              <li key={id}>
                <i className={id} />
                {t(groups[id] ?? id)}
              </li>
            ))}
          </ul>
        )}
        <div className="fs-tools">
          {!horizontal && (
            <Choices
              className="fs-widths"
              label={t('内容宽度')}
              options={(Object.keys(widths) as Width[]).map((id) => ({ id, label: t(widths[id]) }))}
              value={width}
              pick={setWidth}
            />
          )}
          <Choices
            className="fs-switch"
            options={[
              { id: 'rows', label: t('纵向展示'), icon: <Rows3 /> },
              { id: 'columns', label: t('横向展示'), icon: <BarChart3 /> },
            ]}
            value={horizontal ? 'columns' : 'rows'}
            pick={(id) => setHorizontal(id === 'columns')}
          />
          <Button
            variant="ghost"
            size="icon"
            className="fs-exit"
            title={t('退出全屏')}
            aria-label={t('退出全屏')}
            onClick={exit}
          >
            <X />
          </Button>
        </div>
      </header>
      <div className="fs-body">
        {horizontal && (
          <div className="fs-grid" aria-hidden="true">
            {ticksUpTo(top).map((n) => (
              <span key={n} style={barStyle(n / top)}>
                {percent ? formatPercent(n) : formatCount(n)}
              </span>
            ))}
          </div>
        )}
        <div ref={scroller} key={String(horizontal)} className="fs-list" style={valueRoom(items)}>
          <GradualRows
            rows={items}
            view={view}
            rowKey={(item) => item.id}
            render={(item) => <Entry item={item} horizontal={horizontal} />}
          />
        </div>
      </div>
    </section>
  )
}
