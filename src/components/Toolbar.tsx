import { ArrowDownWideNarrow, ArrowUpNarrowWide, Maximize2 } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ShareData } from '../lib/shareImage'
import { ChooseCards, type Choice } from './CardPicker'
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
  choice,
  build,
  onFullscreen,
  children,
}: {
  title: string
  count: number
  /** The longest count, so that a shorter one does not move the controls beside it. */
  digits?: number
  t: Translate
  asc?: boolean
  sort?: (asc: boolean) => void
  choice?: Choice
  build: () => ShareData
  onFullscreen?: () => void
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
        {sort && (
          <Button variant="outline" className="tool sort" onClick={() => sort(!asc)}>
            {asc ? <ArrowUpNarrowWide /> : <ArrowDownWideNarrow />}
            {t(asc ? '从低到高' : '从高到低')}
          </Button>
        )}
        {choice && <ChooseCards t={t} {...choice} />}
        <ShareImage t={t} disabled={!count} build={build} />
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
