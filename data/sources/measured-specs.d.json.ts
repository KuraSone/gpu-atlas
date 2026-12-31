import type { Entry } from '../../src/catalog/measuredSpecs'

declare const data: {
  specs: Record<string, Record<string, Entry>>
  gaps: Record<string, Record<string, string>>
}
export default data
