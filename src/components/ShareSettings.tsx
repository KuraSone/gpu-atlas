import { ChevronLeft, ChevronRight, ListChecks } from 'lucide-react'
import type { ReactNode } from 'react'
import display from '../../data/catalog/display.json'
import { firstSection, type ShareData } from '../lib/shareImage'
import type { View } from '../lib/sharing'
import Choices from './Choices'
import { Button } from './ui/button'

const { defaultSize, pageSizes } = display.share

/** How many cards a picture can show. The last choice is all of them. */
export const sizesFor = (total: number) => [...pageSizes.filter((n) => n < total), Infinity]
/** Several rankings in one picture are not split into pages. */
export const isPaged = (data: ShareData) => data.sections.length === 1

const Setting = ({ title, more, children }: { title: string; more?: ReactNode; children: ReactNode }) => (
  <section>
    <h3>
      {title}
      {more}
    </h3>
    {children}
  </section>
)

/** What the picture shows: how many cards, which page of them, and which cards at all. */
export default function ShareSettings({
  t,
  view: { data, start, size },
  source,
  change,
  choose,
}: {
  t: (text: string) => string
  view: View
  /** The cards of the page, before any were picked for the picture. */
  source: ShareData
  change: (next: Partial<View>) => void
  /** Opens the list to pick cards, on a page where they cannot be ticked. */
  choose: (() => void) | false
}) {
  const total = firstSection(data).rows.length
  const end = Math.min(total, start + size)
  const sizes = sizesFor(total)
  const paged = isPaged(data)
  const picked = data !== source
  return (
    <div className="share-settings">
      {paged && sizes.length > 1 && (
        <Setting title={t('每张显示')}>
          <Choices
            className="share-sizes"
            label={t('每张显示')}
            options={sizes.map((n) => ({ id: String(n), label: n === Infinity ? t('全部') : String(n) }))}
            value={String(sizes.includes(size) ? size : Infinity)}
            pick={(n) => change({ size: Number(n) })}
          />
        </Setting>
      )}
      {paged && total > size && (
        <Setting title={t('排名范围')}>
          <div className="share-pages">
            <button
              aria-label={t('上一页')}
              disabled={!start}
              onClick={() => change({ start: start - size })}
            >
              <ChevronLeft />
            </button>
            <span aria-live="polite">
              {start + 1}–{end} <small>/ {total}</small>
            </span>
            <button
              aria-label={t('下一页')}
              disabled={end >= total}
              onClick={() => change({ start: start + size })}
            >
              <ChevronRight />
            </button>
          </div>
        </Setting>
      )}
      {choose && (
        <Setting
          title={t('图中显卡')}
          more={
            picked && (
              <button className="share-all" onClick={() => change({ size: defaultSize, data: source })}>
                {t('恢复全部')}
              </button>
            )
          }
        >
          <Button variant="outline" className="tool pick-gpus" onClick={choose}>
            <ListChecks />
            {t('选择显卡')}
            <small>{picked ? total : t('全部')}</small>
          </Button>
        </Setting>
      )}
    </div>
  )
}
