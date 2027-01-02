import type { Arch } from './architectures'
import type { ByField, Category, Field } from './fields'
import { entriesOf } from '../lib/keys'
import { isModded, type Edition } from './editions'
import type { Form } from './forms'
import { inGroup, type Group } from './modelPatterns'
import { vendorOf, type Vendor } from './vendors'

/** Rows of a file in data/catalog. Their names are plain strings to TypeScript, so check-data.mts looks each one up. */
export const ruleRows = <Row extends CardMatch>(rows: readonly object[]) => rows as Row[]

/** Which cards a row of data/catalog is about. A row without a condition takes every card. */
export type CardMatch = {
  productIds?: string[]
  exceptIds?: string[]
  name?: string
  group?: Group
  vendor?: Vendor
  architectures?: Arch[]
  category?: Category
  exceptCategory?: Category
  forms?: Form[]
  exceptForms?: Form[]
  chips?: string[]
  exceptChips?: string[]
  chipCount?: number
  modded?: boolean
  /** Values that the card already has. */
  having?: ByField<string | number>
}
/** A row about certain fields, by a pattern or by their names. */
export type CardRule = CardMatch & { fields?: string | string[]; url?: string; reason: string }

type Card = {
  id?: string
  name?: string
  arch?: Arch
  category?: Category
  form?: Form
  codenames?: string[]
  edition?: Edition
  values?: ByField<number | null>
  attrs?: ByField<string>
}

const compiled = new Map<string, RegExp>()
function pattern(text: string) {
  const known = compiled.get(text)
  if (known) return known
  const made = new RegExp(text)
  compiled.set(text, made)
  return made
}

const lists = <T extends string>(list: T[] | undefined, value: T | undefined) =>
  !list || (value !== undefined && list.includes(value))
const names = <T extends string>(list: T[], value: T | undefined) =>
  value !== undefined && list.includes(value)

/** The one place that decides whether a row is about a card. */
export function fitsCard(row: CardMatch, g: Card) {
  const codes = g.codenames ?? []
  return (
    lists(row.productIds, g.id) &&
    !names(row.exceptIds ?? [], g.id) &&
    (!row.name || pattern(row.name).test(g.name ?? '')) &&
    (!row.group || inGroup({ id: g.id ?? '' }, row.group)) &&
    (!row.vendor || (!!g.arch && row.vendor === vendorOf({ arch: g.arch }))) &&
    lists(row.architectures, g.arch) &&
    (!row.category || row.category === g.category) &&
    (!row.exceptCategory || row.exceptCategory !== g.category) &&
    lists(row.forms, g.form) &&
    !names(row.exceptForms ?? [], g.form) &&
    (!row.chips || codes.some((code) => row.chips!.includes(code))) &&
    !codes.some((code) => row.exceptChips?.includes(code)) &&
    (row.chipCount === undefined || row.chipCount === codes.length) &&
    (row.modded === undefined || row.modded === isModded(g)) &&
    entriesOf(row.having ?? {}).every(([k, value]) => (g.values?.[k] ?? g.attrs?.[k]) === value)
  )
}

export const aboutField = ({ fields }: { fields?: string | string[] }, k: Field) =>
  !fields || (typeof fields === 'string' ? pattern(fields).test(k) : fields.includes(k))

/** The first row that fits a card and a field gives the reason. */
export function ruleReason(rows: CardRule[], g: Card, k: Field, url = '') {
  const reason =
    rows.find((row) => aboutField(row, k) && (!row.url || pattern(row.url).test(url)) && fitsCard(row, g))
      ?.reason ?? ''
  return reason.replace('<arch>', g.arch ?? '').replace('<chips>', (g.codenames ?? []).join('/'))
}
