import display from '../../data/catalog/display.json'
import fields from '../../data/catalog/fields.json'

export type Metric = keyof typeof fields.metrics
export type Attribute = keyof typeof fields.attributes
export type Category = keyof typeof fields.categories
/** Everything that is recorded of a card. A name that is not in fields.json does not compile. */
export type Field = Metric | Attribute | 'codename'
/** What is known of some fields. Those of another kind, such as the process among the figures, are always empty. */
export type ByField<T> = Partial<Record<Field, T>>

export const { categories, metrics, attributes } = fields
export const isMetric = (k: string): k is Metric => Object.hasOwn(metrics, k)
export const isAttribute = (k: string): k is Attribute => Object.hasOwn(attributes, k)
const units: ByField<string> = fields.units
export const unit = (k: Field) => units[k] ?? (k.startsWith('int') ? 'TOPS' : 'TFLOPS')
// The choices of the page. check-data.mts makes sure that these names exist.
export const defaultMetric = display.defaultMetric as Metric
export const visibleKeys = display.visibleKeys as Metric[]
export const specColumns = display.specColumns as Metric[]
export const cardKeys = display.cardKeys as Metric[]
export { architectures } from './architectures'
