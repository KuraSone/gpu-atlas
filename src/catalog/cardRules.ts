import { inGroup } from './modelPatterns'
import { vendorOf, type Vendor } from './vendors'

/** Which cards a row of data/catalog is about. A row without a condition takes every card. */
export type CardMatch = {
  productIds?: string[]
  exceptIds?: string[]
  name?: string
  group?: string
  vendor?: Vendor
  architectures?: string[]
  category?: string
  exceptCategory?: string
  forms?: string[]
  exceptForms?: string[]
  chips?: string[]
  exceptChips?: string[]
  chipCount?: number
  modded?: boolean
  /** Values that the card already has. */
  having?: Record<string, string | number | undefined>
}
/** A row about certain fields, by a pattern or by their names. */
export type CardRule = CardMatch & { fields?: string | string[]; url?: string; reason: string }

type Card = {
  id?: string
  name?: string
  arch?: string
  category?: string
  form?: string
  codenames?: string[]
  modded?: boolean
  values?: Record<string, number | null>
  attrs?: Record<string, string>
}

const compiled = new Map<string, RegExp>()
function pattern(text: string) {
  const known = compiled.get(text)
  if (known) return known
  const made = new RegExp(text)
  compiled.set(text, made)
  return made
}

const lists = (list: string[] | undefined, value: string | undefined) =>
  !list || (value !== undefined && list.includes(value))
const names = (list: string[], value: string | undefined) => value !== undefined && list.includes(value)

/** The one place that decides whether a row is about a card. */
export function fitsCard(row: CardMatch, g: Card) {
  const codes = g.codenames ?? []
  return (
    lists(row.productIds, g.id) &&
    !names(row.exceptIds ?? [], g.id) &&
    (!row.name || pattern(row.name).test(g.name ?? '')) &&
    (!row.group || inGroup({ id: g.id ?? '' }, row.group)) &&
    (!row.vendor || row.vendor === vendorOf({ arch: g.arch ?? '' })) &&
    lists(row.architectures, g.arch) &&
    (!row.category || row.category === g.category) &&
    (!row.exceptCategory || row.exceptCategory !== g.category) &&
    lists(row.forms, g.form) &&
    !names(row.exceptForms ?? [], g.form) &&
    (!row.chips || codes.some((code) => row.chips!.includes(code))) &&
    !codes.some((code) => row.exceptChips?.includes(code)) &&
    (row.chipCount === undefined || row.chipCount === codes.length) &&
    (row.modded === undefined || row.modded === !!g.modded) &&
    Object.entries(row.having ?? {}).every(([k, value]) => (g.values?.[k] ?? g.attrs?.[k]) === value)
  )
}

export const aboutField = ({ fields }: { fields?: string | string[] }, k: string) =>
  !fields || (typeof fields === 'string' ? pattern(fields).test(k) : fields.includes(k))

/** The first row that fits a card and a field gives the reason. */
export function ruleReason(rows: CardRule[], g: Card, k: string, url = '') {
  const reason =
    rows.find((row) => aboutField(row, k) && (!row.url || pattern(row.url).test(url)) && fitsCard(row, g))
      ?.reason ?? ''
  return reason.replace('<arch>', g.arch ?? '').replace('<chips>', (g.codenames ?? []).join('/'))
}
