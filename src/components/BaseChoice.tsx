import { useState } from 'react'
import { Percent, Search } from 'lucide-react'
import { compactText } from '../catalog/search'
import type { Card } from './CardPicker'
import GradualRows from './GradualRows'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'
import { Input } from './ui/input'

type Translate = (text: string) => string
export type Base = {
  /** The card that counts as 100%. `missing` tells that it has no figure for the current metric. */
  current?: { id: string; name: string; detail: string; missing: boolean } | undefined
  cards: () => Card[]
  pick: (id: string) => void
  clear: () => void
}

function BaseList({ cards, base, t }: { cards: Card[]; base: Base; t: Translate }) {
  const [query, setQuery] = useState('')
  const wanted = compactText(query)
  // B300 is also part of GB300, so the card with the very name comes first, then names that start with it.
  const distance = ({ name }: Card) => {
    const text = compactText(name)
    return text === wanted ? 0 : text.startsWith(wanted) ? 1 : 2
  }
  const rows = cards
    .filter((row) => compactText(row.name + row.detail).includes(wanted))
    .sort((a, b) => distance(a) - distance(b))
  return (
    <>
      <div className="relative mx-5 my-3">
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
      <div className="dialog-body picker-list base-list">
        <GradualRows
          rows={rows}
          view={query}
          rowKey={(row) => row.id}
          rest="div"
          render={(row) => (
            <button
              className={'option' + (row.id === base.current?.id ? ' active' : '')}
              aria-pressed={row.id === base.current?.id}
              onClick={() => base.pick(row.id)}
            >
              <span>
                <b>{row.name}</b>
                <small>{row.detail}</small>
              </span>
              {row.value && <strong>{row.value}</strong>}
            </button>
          )}
        />
        {!rows.length && <p>{t('没有匹配的显卡')}</p>}
      </div>
    </>
  )
}

/** Picks the card that counts as 100%, out of every card with a figure and not only the listed ones. */
export default function BaseChoice({ base, t }: { base: Base; t: Translate }) {
  const [cards, setCards] = useState<Card[]>()
  const close = () => setCards(undefined)
  const pick = (id: string) => {
    base.pick(id)
    close()
  }
  return (
    <>
      <Button
        variant="outline"
        className="tool base-open"
        title={t('选一张显卡作为 100%，其他显卡按它换算')}
        aria-pressed={!!base.current}
        onClick={() => setCards(base.cards())}
      >
        <Percent />
        {t('设基准')}
      </Button>
      {cards && (
        <Dialog open onOpenChange={(open) => !open && close()}>
          <DialogContent className="dialog share-panel p-0" closeLabel={t('关闭')}>
            <DialogHeader>
              <DialogTitle>{t('选一张显卡作为 100%')}</DialogTitle>
            </DialogHeader>
            <BaseList cards={cards} base={{ ...base, pick }} t={t} />
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}
