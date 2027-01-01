import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ListChecks,
  Maximize2,
  SlidersHorizontal,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { ShareData } from '../lib/shareImage'
import type { Selection } from '../lib/useSelection'
import ShareImage from './ShareImage'
import { Badge } from './ui/badge'
import { Button } from './ui/button'

type Translate = (text: string) => string
export default function Toolbar({
  title,
  count,
  digits = 3,
  t,
  asc,
  sort,
  selection,
  build,
  onFullscreen,
  filter,
  children,
}: {
  title: string
  count: number
  /** The longest count, so that a shorter one does not move the controls beside it. */
  digits?: number | undefined
  t: Translate
  asc?: boolean
  sort?: (asc: boolean) => void
  selection?: Selection
  /** Shares the list, on a page without cards to tick. Elsewhere the ticked ones are shared. */
  build?: () => ShareData
  onFullscreen?: (() => void) | undefined
  /** Opens the filters, on a phone. */
  filter?: { count: number; open: () => void } | false
  children?: ReactNode
}) {
  return (
    <div className="toolbar flex items-center justify-between">
      <h2>
        <span className="toolbar-title">{title}</span>
        <Badge variant="secondary" style={{ minWidth: `calc(${digits}ch + 14px)` }}>
          {count}
        </Badge>
      </h2>
      {children}
      <div className="toolbar-actions flex gap-2">
        {filter && (
          <Button variant="outline" className="tool filter-open" onClick={filter.open}>
            <SlidersHorizontal />
            {t('筛选条件')}
            {filter.count > 0 && <Badge variant="secondary">{filter.count}</Badge>}
          </Button>
        )}
        {sort && (
          <Button
            variant="outline"
            className="tool sort"
            title={t(asc ? '从低到高' : '从高到低')}
            onClick={() => sort(!asc)}
          >
            {asc ? <ArrowUpNarrowWide /> : <ArrowDownWideNarrow />}
            <span>{t(asc ? '从低到高' : '从高到低')}</span>
          </Button>
        )}
        {selection && (
          <Button
            variant="outline"
            className="tool choose"
            title={t('勾选显卡，再只看、不看、对比或分享它们')}
            aria-pressed={!!selection.ids}
            onClick={selection.ids ? selection.stop : selection.start}
          >
            <ListChecks />
            <span>{t('选卡')}</span>
          </Button>
        )}
        {build && <ShareImage t={t} disabled={!count} build={build} choosable />}
        {onFullscreen && (
          <Button
            variant="outline"
            className="tool expand"
            disabled={!count}
            title={t('全屏展示排行')}
            aria-label={t('全屏展示排行')}
            onClick={onFullscreen}
          >
            <Maximize2 />
          </Button>
        )}
      </div>
    </div>
  )
}
