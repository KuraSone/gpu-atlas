import { inGroup } from './modelPatterns'
import type { GPU } from './data'

/** A row of a table in data/catalog. The first row that fits a card and a field gives the reason. */
export type CardRule = {
  fields?: string
  url?: string
  name?: string
  group?: string
  architectures?: string[]
  category?: string
  form?: string
  modded?: boolean
  reason: string
}

const compiled = new Map<string, RegExp>()
function pattern(text: string) {
  const known = compiled.get(text)
  if (known) return known
  const made = new RegExp(text)
  compiled.set(text, made)
  return made
}

const fits = (row: CardRule, g: GPU, k: string, url: string) =>
  (!row.fields || pattern(row.fields).test(k)) &&
  (!row.url || pattern(row.url).test(url)) &&
  (!row.name || pattern(row.name).test(g.name)) &&
  (!row.group || inGroup(g, row.group)) &&
  (!row.architectures || row.architectures.includes(g.arch)) &&
  (!row.category || row.category === g.category) &&
  (!row.form || row.form === g.form) &&
  (row.modded === undefined || row.modded === !!g.modded)

export function ruleReason(rows: CardRule[], g: GPU, k: string, url = '') {
  const reason = rows.find((row) => fits(row, g, k, url))?.reason ?? ''
  return reason.replace('<arch>', g.arch).replace('<chips>', g.codenames.join('/'))
}
