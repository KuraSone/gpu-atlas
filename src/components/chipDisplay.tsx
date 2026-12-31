import type { ReactNode } from 'react'
import { formatCount } from './gpuDisplay'
import { chipUnit, type ChipCell } from '../catalog/chipCatalog'

type Translate = (text: string) => string

export const chipFieldTitle = (t: Translate, label: string, key: string) =>
  t(label) + (chipUnit(key) ? ' (' + t(chipUnit(key)) + ')' : '')

export const chipText = (cell: ChipCell, t: Translate) =>
  cell.value == null
    ? t(cell.status === 'not_applicable' ? '不适用' : (cell.label ?? '未核实'))
    : formatCount(cell.value)

const marks: Record<string, [string, string]> = {
  derived: ['*', '按规格推算'],
  reference: ['†', '第三方参考'],
  measured: ['‡', '用户实测'],
}
export function ChipValue({
  cell,
  t,
  withReason,
  children,
}: {
  cell: ChipCell
  t: Translate
  withReason?: boolean
  children?: ReactNode
}) {
  const reason = cell.reason && t(cell.reason)
  const mark = marks[cell.status]
  return (
    <>
      <span className={cell.value == null ? 'blank' : undefined} title={reason}>
        {chipText(cell, t)}
      </span>
      {withReason && mark && <sup title={reason ?? t(mark[1])}>{mark[0]}</sup>}
      {children}
      {withReason && reason && <small className="block">{reason}</small>}
    </>
  )
}
