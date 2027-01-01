import { Eye, EyeOff, RotateCcw, X } from 'lucide-react'
import { cn } from '../lib/utils'
import { Button } from './ui/button'

type Translate = (text: string) => string
/** `absent` marks a chosen card that the current metric or filters leave out. */
export type ChosenCard = { id: string; label: string; absent?: boolean }
// Says which cards the list is limited to, or which ones it leaves out.
export function ShownBar({
  only,
  items,
  t,
  remove,
  clear,
}: {
  only: boolean
  items: ChosenCard[]
  t: Translate
  remove: (id: string) => void
  clear: () => void
}) {
  if (!items.length) return null
  const action = t(only ? '移除' : '恢复显示')
  return (
    <div className="hidden-bar" role="region" aria-label={t(only ? '只看选中的显卡' : '已隐藏')}>
      <span className="hidden-bar-label">
        {only ? <Eye /> : <EyeOff />}
        {t(only ? '只显示' : '已隐藏')} {items.length}
      </span>
      <div className="hidden-chips">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={cn('hidden-chip', item.absent && 'absent')}
            title={action + ' ' + item.label + (item.absent ? ' · ' + t('不在当前列表中') : '')}
            onClick={() => remove(item.id)}
          >
            <span>{item.label}</span>
            <X />
          </button>
        ))}
      </div>
      <Button variant="ghost" size="sm" className="hidden-restore h-7 px-2" onClick={clear}>
        <RotateCcw className="size-3.5" />
        {t(only ? '显示全部' : '恢复全部')}
      </Button>
    </div>
  )
}

// Filters still match some cards, but the choice leaves none of them.
export function NoneShown({ only, t, clear }: { only: boolean; t: Translate; clear: () => void }) {
  return (
    <>
      {t(only ? '选中的显卡都不在当前列表中' : '当前列表中的显卡已全部隐藏')}
      <br />
      <Button className="primary" onClick={clear}>
        {t(only ? '显示全部' : '恢复全部')}
      </Button>
    </>
  )
}
