import { cn, wrapAfterDots } from '../lib/utils'
import Bar from './Bar'
import { InComparison, openRow, Rank } from './CatalogRows'
import type { Item } from './FullscreenLadder'

export default function GameRow({
  item: { rank, name, detail, value, ratio, group },
  title,
  ticked,
  picked,
  press,
  t,
}: {
  item: Item
  title: string
  ticked: boolean | undefined
  /** Whether the card is in the comparison. */
  picked: boolean
  press: () => void
  t: (text: string) => string
}) {
  return (
    <div className={cn('row item ranking-row game-row opens', ticked && 'ticked')} onClick={openRow(press)}>
      <Rank rank={rank} ticked={ticked} />
      <button className="name" title={title} aria-pressed={ticked} onClick={press}>
        <b>
          {name}
          {picked && <InComparison t={t} />}
        </b>
        {detail && <small>{wrapAfterDots(detail)}</small>}
      </button>
      <div className="chart">
        <Bar tone={group} ratio={ratio} />
        <strong>{value}</strong>
      </div>
    </div>
  )
}
