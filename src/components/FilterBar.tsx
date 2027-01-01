import { X } from 'lucide-react'
import { cn } from '../lib/utils'
import BaseChoice, { type Base } from './BaseChoice'

export type Picked = { group: string; title: string; labels: string[]; remove: (index?: number) => void }

/** What the list is filtered by. It keeps its one row when empty, so that a filter never moves the list. */
export default function FilterBar({
  picked,
  t,
  base,
  empty = '未加筛选条件',
}: {
  picked: Picked[]
  t: (text: string) => string
  base?: Base
  empty?: string
}) {
  // Many options of one group share a chip, which clears them together.
  const chips = picked.flatMap(({ group, title, labels, remove }) =>
    labels.length > 2
      ? [{ key: group, label: `${title} · ${labels.length} ${t('项')}`, run: () => remove() }]
      : labels.map((label, i) => ({ key: group + ' ' + label, label, run: () => remove(i) })),
  )
  const current = base?.current
  const baseLabel = current && current.name + (current.missing ? ' · ' + t('无此项数据') : ' = 100%')
  const bar = (
    <div className="filter-bar" role="region" aria-label={t('已选条件')}>
      {baseLabel && (
        <button
          type="button"
          className={cn('hidden-chip base-chip', current.missing && 'absent')}
          title={current.name + ' · ' + current.detail}
          aria-label={t('取消基准') + ' ' + current.name}
          onClick={base.clear}
        >
          <span>{baseLabel}</span>
          <X />
        </button>
      )}
      {chips.map(({ key, label, run }) => (
        <button
          key={key}
          type="button"
          className="hidden-chip"
          title={t('移除') + ' ' + label}
          aria-label={t('移除') + ' ' + label}
          onClick={run}
        >
          <span>{label}</span>
          <X />
        </button>
      ))}
      {!chips.length && !baseLabel && t(empty)}
    </div>
  )
  if (!base) return bar
  return (
    <div className="filter-line">
      {bar}
      <BaseChoice base={base} t={t} />
    </div>
  )
}
