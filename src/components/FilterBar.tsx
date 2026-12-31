import { X } from 'lucide-react'

export type Picked = { group: string; title: string; labels: string[]; remove: (index?: number) => void }

/** What the list is filtered by. It keeps its one row when empty, so that a filter never moves the list. */
export default function FilterBar({ picked, t }: { picked: Picked[]; t: (text: string) => string }) {
  // Many options of one group share a chip, which clears them together.
  const chips = picked.flatMap(({ group, title, labels, remove }) =>
    labels.length > 2
      ? [{ key: group, label: `${title} · ${labels.length} ${t('项')}`, run: () => remove() }]
      : labels.map((label, i) => ({ key: group + ' ' + label, label, run: () => remove(i) })),
  )
  return (
    <div className="filter-bar" role="region" aria-label={t('已选条件')}>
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
      {!chips.length && t('未加筛选条件')}
    </div>
  )
}
