import { isModded } from './editions'
import { isMetric, type Field } from './fields'
import { Status } from './status'
import type { GPU } from './data'
import { classifySource, type SourceCategory } from './sourceCategories'
import { isOfficial } from './vendors'

// The fields of a card are read-only everywhere else, so every change of a value goes through here.

function currentValue(g: GPU, k: Field) {
  return k === 'codename' ? g.codenames[0] : (g.attrs?.[k] ?? g.values[k])
}
export function valueIsOfficial(g: GPU, k: Field) {
  const value = currentValue(g, k)
  const state = g.state[k]
  const urls = g.evidence[k] ?? []
  return (
    value != null &&
    (state === Status.published || state === Status.derived) &&
    urls.length > 0 &&
    urls.every(isOfficial)
  )
}

/** Why a value is written. It depends on the source, whatever the value itself rests on. */
export const Policy = {
  /** Only where nothing is known. */
  fill: 'fill',
  /** Also in place of a figure that was calculated. */
  replaceEstimate: 'replaceEstimate',
  /** In place of anything but an official figure. */
  official: 'official',
  /** In place of anything but an official listing, on a card as it was sold. */
  measurement: 'measurement',
  /** In place of anything but an official listing. Follows the listings in the export. */
  recompute: 'recompute',
  /** A correction, or a figure that depends on one that changed. */
  override: 'override',
} as const
export type Policy = (typeof Policy)[keyof typeof Policy]

const excluded = (g: GPU, k: Field) => g.state[k] === Status.not_applicable
const listed = (g: GPU, k: Field) => g.state[k] === Status.published && valueIsOfficial(g, k)
/** Whether a policy may replace what a field holds now. */
const mayWrite: Record<Policy, (g: GPU, k: Field) => boolean> = {
  fill: (g, k) => !excluded(g, k) && currentValue(g, k) == null,
  replaceEstimate: (g, k) => !excluded(g, k) && (currentValue(g, k) == null || g.state[k] === Status.derived),
  official: (g, k) => !excluded(g, k) && !valueIsOfficial(g, k),
  measurement: (g, k) => !excluded(g, k) && !isModded(g) && !listed(g, k),
  recompute: (g, k) => !listed(g, k),
  override: () => true,
}

type Entry = {
  value: number | string | null
  status: Status
  sources: string[]
  formula?: string
}
/** What no entry may say, whoever writes it. The rest of the site relies on that. */
function contradiction(key: Field, { value, status, formula }: Entry) {
  const blank = status === Status.not_applicable || status === Status.unpublished
  if ((value === null) !== blank) return '无效空值'
  if (value !== null && isMetric(key) !== (typeof value === 'number')) return '规格类型不符'
  if (typeof value === 'number' && !(Number.isFinite(value) && value > 0)) return '无效规格'
  if (formula && status !== Status.derived) return '公式只能用于计算值'
}
type Writable<T> = { -readonly [K in keyof T]: T[K] }

export function writeSpec(g: GPU, key: Field, entry: Entry, policy: Policy = Policy.fill) {
  const { value, status, sources, formula } = entry
  if (!mayWrite[policy](g, key)) return false
  const wrong = contradiction(key, entry) ?? (value === null && currentValue(g, key) != null && '无效空值')
  if (wrong) throw Error(wrong + ' ' + g.id + ' ' + key)
  const state: Writable<GPU['state']> = g.state
  const evidence: Writable<GPU['evidence']> = g.evidence
  if (key === 'codename') {
    if (g.codenames.join(' / ') !== value) throw Error('核心代号不一致 ' + g.id)
  } else if (typeof value === 'string') {
    const attrs: Writable<NonNullable<GPU['attrs']>> = (g.attrs ??= {})
    attrs[key] = value
  } else if (value !== null) {
    const values: Writable<GPU['values']> = g.values
    // Only what floating point adds to a sum goes. The page rounds what it shows.
    values[key] = Number(value.toPrecision(12))
  }
  // Recomputed fields follow the original listings in the JSON export.
  if (policy === Policy.recompute) delete state[key]
  state[key] = status
  evidence[key] = [...new Set(sources)]
  setCategory(g, key, classifySource({ status, sources, value }))
  const calculations: Writable<NonNullable<GPU['calculations']>> | undefined = formula
    ? (g.calculations ??= {})
    : g.calculations
  if (formula) calculations![key] = formula
  else delete calculations?.[key]
  return true
}

/** For figures that two fields share, so that they also share the better source. */
export function setCategory(g: GPU, key: Field, category: SourceCategory | undefined) {
  const categories: Writable<GPU['sourceCategories']> = g.sourceCategories
  if (category) categories[key] = category
  else delete categories[key]
}

/** Keeps the documents that were read for a field, when they say nothing that could be written. */
export function noteSources(g: GPU, key: Field, urls: string[]) {
  const evidence: Writable<GPU['evidence']> = g.evidence
  evidence[key] = urls
}

/** Forgets fields that described another card. */
export function clearSpecs(g: GPU, keys: Field[]) {
  const values: Writable<GPU['values']> = g.values
  for (const k of keys) {
    if (k in values) values[k] = null
    for (const map of [g.attrs, g.state, g.evidence, g.sourceCategories, g.calculations])
      delete (map as Partial<Record<Field, unknown>> | undefined)?.[k]
  }
}

export function inputSources(g: GPU, inputs: Field[], source?: string) {
  return [...(source ? [source] : []), ...inputs.flatMap((key) => g.evidence[key] ?? [])]
}
