import type { Metric } from '../catalog/fields'
import Choices from './Choices'
import { quantities, quantityOf, unitsOf, useMeasure, type Quantity } from './gpuDisplay'

export type PickUnit = (quantity: Quantity, unit: string) => void
const labels: Record<Quantity, string> = { flops: '算力单位', bandwidth: '带宽单位' }

/** Switches the units of the metrics on a page. */
export default function UnitChoice({
  shown,
  t,
  pick,
}: {
  shown: Metric[]
  t: (text: string) => string
  pick: PickUnit
}) {
  const { units, isRelative } = useMeasure()
  const present = new Set(shown.map(quantityOf))
  return (
    <div className="unit-choices">
      {quantities
        .filter((quantity) => present.has(quantity))
        .map((quantity) => (
          <Choices
            key={quantity}
            className="variants units"
            label={t(labels[quantity])}
            options={unitsOf(quantity).map((id) => ({ id, label: id }))}
            // Percentages have no unit. Picking one goes back to the figures themselves.
            value={
              shown.every((k) => quantityOf(k) !== quantity || isRelative(k)) ? undefined : units[quantity]
            }
            pick={(id) => pick(quantity, id)}
          />
        ))}
    </div>
  )
}
