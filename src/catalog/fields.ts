import fields from '../../data/catalog/fields.json'

// The listed keys are certain to exist, any other string may not.
type Table<Known> = Known & Record<string, string>
export const categories: Table<typeof fields.categories> = fields.categories
export const metrics: Table<typeof fields.metrics> = fields.metrics
export const attributes: Table<typeof fields.attributes> = fields.attributes
const units: Record<string, string> = fields.units
export const unit = (k: string) => units[k] ?? (k.startsWith('int') ? 'TOPS' : 'TFLOPS')
export { architectures } from './architectures'
