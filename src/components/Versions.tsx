import type { ListedGPU } from '../catalog/data'
import Choices from './Choices'

/** Turns between the cards that share a row of the ladder, the smallest memory first. */
export default function Versions({
  cards,
  value,
  pick,
  t,
  subtitle,
}: {
  cards: ListedGPU[]
  value: ListedGPU
  pick: (g: ListedGPU) => void
  t: (text: string) => string
  subtitle: (g: ListedGPU) => string
}) {
  if (cards.length < 2) return null
  return (
    <Choices
      className="variants versions"
      label={t('显存版本')}
      options={cards
        .toSorted((a, b) => parseFloat(a.detail) - parseFloat(b.detail))
        .map((g) => ({ id: g.id, label: subtitle(g) }))}
      value={value.id}
      pick={(id) => pick(cards.find((g) => g.id === id)!)}
    />
  )
}
