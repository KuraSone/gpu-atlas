import { useEffect, useState, type ReactNode } from 'react'
import { Eye, EyeOff, Scale, X } from 'lucide-react'
import type { ListedGPU } from '../catalog/data'
import { comparing } from '../catalog/sections'
import { everything, limitTo, type Limit, type Shown } from '../catalog/shown'
import { maxPicked } from '../catalog/usePicked'
import { addLayer } from '../lib/navigation'
import { firstSection, type ShareData } from '../lib/shareImage'
import type { Selection } from '../lib/useSelection'
import ShareImage from './ShareImage'
import { Button } from './ui/button'

type Action = {
  label: string
  icon: ReactNode
  run: () => void
  /** Stays on until it is pressed again. */
  pressed?: boolean
  disabled?: boolean
  title?: string
}

/** Says what can be done with the cards ticked in the list. It rises from the bottom edge while cards are ticked. */
export default function SelectBar({
  selection: { ids, set, stop },
  listed,
  shown,
  apply,
  comparable,
  compare,
  share,
  t,
}: {
  selection: Selection
  /** Every card of the list, also those further down. */
  listed: string[]
  shown: Shown
  /** Limits the list to the ticked cards, leaves them out, or shows everything again. */
  apply: (shown: Shown) => void
  /** Those of the cards that have specifications to compare. */
  comparable: (ids: string[]) => ListedGPU[]
  compare: (cards: ListedGPU[]) => void
  share: (ids: string[]) => ShareData
  t: (text: string) => string
}) {
  const on = !!ids
  // The bar keeps its words while it leaves.
  const [last, setLast] = useState(ids)
  if (ids && ids !== last) setLast(ids)
  useEffect(() => {
    if (!on) return
    const removeLayer = addLayer({ close: stop })
    const onKey = (e: KeyboardEvent) => {
      // A dialog above it closes first.
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[role=dialog]')) stop()
    }
    addEventListener('keydown', onKey)
    return () => {
      removeLayer()
      removeEventListener('keydown', onKey)
    }
  }, [on, stop])
  const chosen = [...(last ?? [])]
  const cards = comparable(chosen)
  const fits = cards.length === chosen.length && cards.length > 1 && cards.length <= maxPicked
  const full = listed.length > 0 && listed.every((id) => last?.has(id))
  const limited = shown.mode !== 'all'
  const view = (mode: Limit) => {
    const pressed = shown.mode === mode
    return { pressed, run: () => apply(pressed ? everything : limitTo(mode, chosen)) }
  }
  const actions: Action[] = [
    { label: '只看', icon: <Eye />, ...view('only') },
    { label: '不看', icon: <EyeOff />, ...view('hidden') },
    ...(comparing
      ? [
          {
            label: '对比',
            icon: <Scale />,
            run: () => {
              stop()
              compare(cards)
            },
            disabled: !fits,
            title: '选 2 到 4 款有规格资料的显卡来对比',
          },
        ]
      : []),
  ]
  // What is left of the list when cards are left out or none is ticked. Otherwise the ticked ones.
  const rest = !chosen.length || shown.mode === 'hidden'
  const shared = rest ? listed : chosen
  return (
    <div className={'select-bar' + (on ? ' on' : '')} role="region" aria-label={t('选择显卡')} inert={!on}>
      {/* A dialog hides the page around every live element, which would touch the whole page each time. */}
      <span className="select-count" aria-live={on ? 'polite' : undefined}>
        {chosen.length ? t('已选 <1> 款').replace('<1>', String(chosen.length)) : t('点选，或沿方框拖选')}
      </span>
      <div className="tick-all">
        <button disabled={full || limited} onClick={() => set([...new Set([...chosen, ...listed])])}>
          {t('全选')}
        </button>
        <button
          disabled={!chosen.length}
          onClick={() => {
            set([])
            apply(everything)
          }}
        >
          {t('清空')}
        </button>
      </div>
      <div className="select-actions">
        {actions.map(({ label, icon, run, pressed, disabled, title }) => (
          <Button
            key={label}
            variant="outline"
            className="tool"
            disabled={!chosen.length || disabled}
            title={title && t(title)}
            aria-pressed={pressed}
            onClick={run}
          >
            {icon}
            {t(label)}
          </Button>
        ))}
        {/* The ticks stay below the picture, for whatever comes next. */}
        <ShareImage
          t={t}
          // All of a long list would be one endless picture, so that starts with the first ones.
          whole={!rest && (limited || !full)}
          disabled={!on || !firstSection(share(rest ? listed.slice(0, 1) : chosen)).rows.length}
          build={() => share(shared)}
        />
      </div>
      <Button variant="ghost" size="icon-sm" className="select-close" aria-label={t('关闭')} onClick={stop}>
        <X />
      </Button>
    </div>
  )
}
