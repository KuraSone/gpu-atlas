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
  digits?: number
  t: Translate
  asc?: boolean
  sort?: (asc: boolean) => void
  selection?: Selection
  build: () => ShareData
  onFullscreen?: () => void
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
            title={t('选择要显示、隐藏或对比的显卡')}
            aria-pressed={!!selection.ids}
            onClick={selection.ids ? selection.stop : selection.start}
          >
            <ListChecks />
            <span>{t('选卡')}</span>
          </Button>
        )}
        {/* It shares the list as it is. While cards are ticked, the bar shares those instead. */}
        <ShareImage t={t} disabled={!count || !!selection?.ids} build={build} choosable={!selection} />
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
