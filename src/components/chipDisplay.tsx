import { Status } from '../catalog/status'
import type { ReactNode } from 'react'
import { formatCount, localUnit } from './gpuDisplay'
import { chipUnit, type CellKey, type ChipCell } from '../catalog/chipCatalog'

type Translate = (text: string) => string

export const chipFieldTitle = (t: Translate, label: string, key: CellKey) =>
  t(label) + (chipUnit(key) ? ' (' + localUnit(t, chipUnit(key)).label + ')' : '')

export const chipText = (cell: ChipCell, t: Translate, key: CellKey) =>
  cell.value == null
    ? t(cell.status === Status.not_applicable ? '不适用' : (cell.label ?? '未核实'))
    : formatCount(cell.value * localUnit(t, chipUnit(key)).factor)

const marks: Partial<Record<ChipCell['status'], [string, string]>> = {
  derived: ['*', '按规格推算'],
  reference: ['†', '第三方参考'],
  measured: ['‡', '用户实测'],
}
export function ChipValue({
  cell,
  field,
  t,
  withReason,
  children,
}: {
  cell: ChipCell
  field: CellKey
  t: Translate
  withReason?: boolean
  children?: ReactNode
}) {
  const reason = cell.reason && t(cell.reason)
  const mark = marks[cell.status]
  return (
    <>
      <span className={cell.value == null ? 'blank' : undefined} title={reason}>
        {chipText(cell, t, field)}
      </span>
      {withReason && mark && <sup title={reason ?? t(mark[1])}>{mark[0]}</sup>}
      {children}
      {withReason && reason && <small className="block">{reason}</small>}
    </>
  )
}
