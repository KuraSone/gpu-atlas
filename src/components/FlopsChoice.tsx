import { use } from 'react'
import Choices from './Choices'
import { Flops, flopsUnits, type FlopsUnit } from './gpuDisplay'

const units = Object.keys(flopsUnits) as FlopsUnit[]

/** Switches the unit of all floating-point throughput. A narrow page only has room for the first letter. */
export default function FlopsChoice({
  t,
  pick,
}: {
  t: (text: string) => string
  pick: (unit: FlopsUnit) => void
}) {
  return (
    <Choices
      className="variants units"
      label={t('算力单位')}
      options={units.map((id) => ({
        id,
        title: id,
        label: (
          <>
            {id[0]}
            <span>{id.slice(1)}</span>
          </>
        ),
      }))}
      value={use(Flops)}
      pick={pick}
    />
  )
}
