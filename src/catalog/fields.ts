import fields from '../../data/catalog/fields.json'
export const categories: Record<string, string> = fields.categories
export const metrics: Record<string, string> = fields.metrics
export const attributes: Record<string, string> = fields.attributes
const units: Record<string, string> = fields.units
export const unit = (k: string) => units[k] ?? (k.startsWith('int') ? 'TOPS' : 'TFLOPS')
export { architectures } from './architectures'
