import { useEffect, useState } from 'react'
import { Eye, EyeOff, Scale, X } from 'lucide-react'
import type { ListedGPU } from '../catalog/data'
import { maxPicked } from '../catalog/usePicked'
import { addLayer } from '../lib/navigation'
import type { Selection } from '../lib/useSelection'
import { Button } from './ui/button'

/** Says what can be done with the cards ticked in the list. It rises from the bottom edge while cards are ticked. */
export default function SelectBar({
  selection: { ids, set, stop },
  listed,
  apply,
  comparable,
  compare,
  t,
}: {
  selection: Selection
  /** Every card of the list, also those further down. */
  listed: string[]
  apply: (only: boolean, ids: string[]) => void
  /** Those of the cards that have specifications to compare. */
  comparable: (ids: string[]) => ListedGPU[]
  compare: (cards: ListedGPU[]) => void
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
  const finish = (run: () => void) => () => {
    stop()
    run()
  }
  const actions = [
    { label: '隐藏', icon: <EyeOff />, run: () => apply(false, chosen) },
    {
      label: '对比',
      icon: <Scale />,
      run: () => compare(cards),
      disabled: !fits,
      title: '选 2 到 4 款有规格资料的显卡来对比',
    },
    { label: '只看所选', icon: <Eye />, run: () => apply(true, chosen), primary: true },
  ]
  return (
    <div className={'select-bar' + (on ? ' on' : '')} role="region" aria-label={t('选择显卡')} inert={!on}>
      {/* A dialog hides the page around every live element, which would touch the whole page each time. */}
      <span className="select-count" aria-live={on ? 'polite' : undefined}>
        {chosen.length ? t('已选 <1> 款').replace('<1>', String(chosen.length)) : t('点选榜单里的显卡')}
      </span>
      <button className="select-all" onClick={() => set(full ? [] : [...new Set([...chosen, ...listed])])}>
        {t(full ? '全不选' : '全选')}
      </button>
      <div className="select-actions">
        {actions.map(({ label, icon, run, primary, disabled, title }) => (
          <Button
            key={label}
            variant={primary ? 'default' : 'outline'}
            className={primary ? 'primary' : 'tool'}
            disabled={!chosen.length || disabled}
            title={title && t(title)}
            onClick={finish(run)}
          >
            {icon}
            {t(label)}
          </Button>
        ))}
      </div>
      <Button variant="ghost" size="icon-sm" className="select-close" aria-label={t('取消')} onClick={stop}>
        <X />
      </Button>
    </div>
  )
}
