import { memo, useCallback, useState } from 'react'
import { ListChecks, Search } from 'lucide-react'
import GradualRows from './GradualRows'
import { Button } from './ui/button'
import { Checkbox } from './ui/checkbox'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'
import { Input } from './ui/input'
import { compactText } from '../catalog/search'
import type { ListedGPU } from '../catalog/data'
import { maxPicked } from '../catalog/usePicked'
import type { Shown } from '../catalog/shown'
import { flip } from '../lib/utils'

type Translate = (text: string) => string
export type Card = { id: string; name: string; detail: string; value?: string }
type Action = {
  label: string
  primary?: boolean
  /** Whether it can take these cards, and what it says when it cannot. */
  fits?: (ids: string[]) => boolean
  limit?: string
  run: (ids: string[]) => void
}

// Memoized, so ticking one card does not draw the whole list again.
const CardOption = memo(function CardOption({
  row,
  checked,
  toggle,
}: {
  row: Card
  checked: boolean
  toggle: (id: string) => void
}) {
  return (
    <label className="option">
      <Checkbox checked={checked} onCheckedChange={() => toggle(row.id)} />
      <span>
        <b>{row.name}</b>
        <small>{row.detail}</small>
      </span>
      {row.value && <strong>{row.value}</strong>}
    </label>
  )
})

// A searchable checklist. It fills a dialog, and the actions say what happens to the ticked cards.
export default function CardPicker({
  rows: cards,
  initial,
  t,
  actions,
  cancel,
}: {
  rows: Card[]
  initial: string[]
  t: Translate
  actions: Action[]
  cancel?: () => void
}) {
  const [ids, setIds] = useState(() => new Set(initial))
  const toggle = useCallback((id: string) => setIds((ids) => new Set(flip([...ids], id))), [])
  const [query, setQuery] = useState('')
  const [only, setOnly] = useState(false)
  const rows = cards.filter(
    (row) => (!only || ids.has(row.id)) && compactText(row.name + row.detail).includes(compactText(query)),
  )
  return (
    <>
      <div className="relative mx-5 mt-3">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          aria-label={t('搜索显卡型号')}
          placeholder={t('搜索显卡型号')}
          className="h-9 pl-8"
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="picker-tools">
        <label>
          <Checkbox checked={only} onCheckedChange={() => setOnly(!only)} />
          {t('仅看已选')} <span aria-live="polite">{ids.size}</span>
        </label>
        <button
          disabled={!rows.length || only}
          onClick={() => setIds(new Set([...ids, ...rows.map((r) => r.id)]))}
        >
          {t('全选')}
        </button>
        <button
          disabled={!ids.size}
          onClick={() => {
            setIds(new Set())
            setOnly(false)
          }}
        >
          {t('清空选择')}
        </button>
      </div>
      <div className="dialog-body picker-list">
        <GradualRows
          rows={rows}
          view={query + only}
          rowKey={(row) => row.id}
          rest="div"
          render={(row) => <CardOption row={row} checked={ids.has(row.id)} toggle={toggle} />}
        />
        {!rows.length && <p>{t(only ? '还没有选择显卡' : '没有匹配的显卡')}</p>}
      </div>
      <div className="picker-actions">
        {cancel && (
          <Button variant="outline" className="tool" onClick={cancel}>
            {t('取消')}
          </Button>
        )}
        {actions.map(({ label, primary, fits, limit, run }) => (
          <Button
            key={label}
            variant={primary ? 'default' : 'outline'}
            disabled={!ids.size || fits?.([...ids]) === false}
            title={limit && t(limit)}
            className={primary ? 'primary' : 'tool'}
            onClick={() => run([...ids])}
          >
            {t(label)}
          </Button>
        ))}
      </div>
    </>
  )
}

export type Choice = {
  // Every card the filters allow, including hidden ones.
  cards: () => Card[]
  shown: Shown
  apply: (only: boolean, ids: string[]) => void
  /** Those of the cards that have specifications to compare. */
  comparable: (ids: string[]) => ListedGPU[]
  compare: (cards: ListedGPU[]) => void
}

export function ChooseCards({ t, cards, shown, apply, comparable, compare }: Choice & { t: Translate }) {
  const [rows, setRows] = useState<Card[]>()
  const close = () => setRows(undefined)
  const run = (only: boolean) => (ids: string[]) => {
    apply(only, ids)
    close()
  }
  return (
    <>
      <Button
        variant="outline"
        className="tool choose"
        title={t('选择要显示、隐藏或对比的显卡')}
        aria-pressed={shown.only}
        onClick={() => setRows(cards())}
      >
        <ListChecks />
        <span>{t('选卡')}</span>
      </Button>
      {rows && (
        <Dialog open onOpenChange={(open) => !open && close()}>
          <DialogContent className="dialog share-panel p-0" closeLabel={t('关闭')}>
            <DialogHeader>
              <DialogTitle>{t('选择显卡')}</DialogTitle>
            </DialogHeader>
            <CardPicker
              rows={rows}
              initial={shown.only ? shown.ids : []}
              t={t}
              actions={[
                { label: '隐藏选中', run: run(false) },
                {
                  label: '对比选中',
                  fits: (ids) => {
                    const { length } = comparable(ids)
                    return length === ids.length && length > 1 && length <= maxPicked
                  },
                  limit: '选 2 到 4 款有规格资料的显卡来对比',
                  run: (ids) => {
                    close()
                    compare(comparable(ids))
                  },
                },
                { label: '只看选中', primary: true, run: run(true) },
              ]}
            />
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}
