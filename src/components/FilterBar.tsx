import { X } from 'lucide-react'
import { cn } from '../lib/utils'

/** The card that counts as 100%. `missing` tells that it has no figure for the current metric. */
export type Base = { name: string; detail: string; missing: boolean; clear: () => void }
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
  base?: Base | undefined
  empty?: string
}) {
  // Many options of one group share a chip, which clears them together.
  const chips = picked.flatMap(({ group, title, labels, remove }) =>
    labels.length > 2
      ? [{ key: group, label: `${title} · ${labels.length} ${t('项')}`, run: () => remove() }]
      : labels.map((label, i) => ({ key: group + ' ' + label, label, run: () => remove(i) })),
  )
  const baseLabel = base && base.name + (base.missing ? ' · ' + t('无此项数据') : ' = 100%')
  return (
    <div className="filter-bar" role="region" aria-label={t('已选条件')}>
      {base && (
        <button
          type="button"
          className={cn('hidden-chip base-chip', base.missing && 'absent')}
          title={base.name + ' · ' + base.detail}
          aria-label={t('取消基准') + ' ' + base.name}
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
}
