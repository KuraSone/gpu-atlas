import { useRef, type CSSProperties, type ReactNode } from 'react'
import type { ListedGPU } from '../catalog/data'
import type { CardAction } from '../lib/dialog'
import { RowSlide } from '../lib/motion'
import type { ShareData } from '../lib/shareImage'
import type { Choice } from '../lib/useChoice'
import { useSweep } from '../lib/useSweep'
import { cn } from '../lib/utils'
import FilterBar, { type Base, type Picked } from './FilterBar'
import type { Stage } from './FullscreenLadder'
import SelectBar from './SelectBar'
import { NoneShown, ShownBar, type ChosenCard } from './ShownBar'
import Toolbar from './Toolbar'
import { Button } from './ui/button'

/** What the site hands to every page with a list of cards. */
export type ListPageProps = {
  english: boolean
  compact: boolean
  show: (g: ListedGPU, actions?: CardAction[]) => void
  /** The cards of the comparison page. */
  picked: ListedGPU[]
  compareCards: (cards: ListedGPU[]) => void
  fullscreen: Stage | undefined
  toggleFullscreen: () => void
}

/** A list of cards between its filters, its tools and the bar for ticked cards. Both ladders and the library use it. */
export default function LadderFrame({
  t,
  title,
  digits,
  className,
  style,
  filters,
  openFilters,
  asc,
  sort,
  onFullscreen,
  tools,
  tabs,
  conditions,
  base,
  rows,
  listed,
  choice,
  chosen,
  found,
  none,
  comparable,
  compare,
  share,
  children,
}: {
  t: (text: string) => string
  title: string
  digits?: number
  className?: string
  style?: CSSProperties | undefined
  /** The panel beside the list. A phone opens it from the tools. */
  filters: ReactNode
  openFilters: (() => void) | false
  asc: boolean
  sort: (asc: boolean) => void
  onFullscreen: (() => void) | undefined
  tools: ReactNode
  tabs: ReactNode
  conditions: Picked[]
  base: Base | undefined
  rows: unknown[]
  /** The ids of the rows. */
  listed: string[]
  choice: Choice
  chosen: ChosenCard[]
  /** Whether the filters leave any card, before the choice of cards applies. */
  found: boolean
  /** What to say and offer when they leave none. */
  none: { text: string; label: string; reset: () => void }
  comparable: (ids: string[]) => ListedGPU[]
  compare: (cards: ListedGPU[]) => void
  share: (ids: string[]) => ShareData
  children: ReactNode
}) {
  const list = useRef<HTMLElement>(null)
  const { shown, selection, remove, apply, showAll } = choice
  const sweep = useSweep(list, listed, choice)
  const count = conditions.reduce((n, { labels }) => n + labels.length, 0)
  return (
    <div className="layout">
      {filters}
      <article
        className={cn('panel', className, selection.ids && 'selecting')}
        ref={list}
        {...sweep}
        style={rows.length ? style : undefined}
      >
        <RowSlide list={list} rows={rows} />
        <Toolbar
          t={t}
          title={title}
          count={rows.length}
          digits={digits}
          filter={openFilters && { count, open: openFilters }}
          asc={asc}
          sort={sort}
          selection={selection}
          onFullscreen={onFullscreen}
        >
          {tools}
        </Toolbar>
        {tabs}
        <FilterBar t={t} picked={conditions} base={base} />
        <ShownBar only={shown.only} items={chosen} t={t} remove={remove} clear={showAll} />
        {rows.length ? (
          children
        ) : (
          <div className="empty">
            {found ? (
              <NoneShown only={shown.only} t={t} clear={showAll} />
            ) : (
              <>
                {t(none.text)}
                <br />
                <Button className="primary" onClick={none.reset}>
                  {t(none.label)}
                </Button>
              </>
            )}
          </div>
        )}
      </article>
      <SelectBar
        selection={selection}
        shown={shown}
        listed={listed}
        apply={apply}
        comparable={comparable}
        compare={compare}
        share={share}
        t={t}
      />
    </div>
  )
}
