import type { GPU } from './data'
import { classifySource, type SourceCategory } from './sourceCategories'
import { isOfficialSource } from './vendors'

export const isOfficial = (url: string) =>
  isOfficialSource(url) && !/^https?:\/\/[^/]+\/en-us\/geforce\/forums/i.test(url)

function currentValue(g: GPU, k: string) {
  return k === 'codename' ? g.codenames[0] : (g.attrs?.[k] ?? g.values[k])
}
export function valueIsOfficial(g: GPU, k: string) {
  const value = currentValue(g, k)
  const urls = g.evidence[k] ?? []
  return (
    value != null &&
    ['published', 'derived'].includes(g.state[k] ?? '') &&
    urls.length > 0 &&
    urls.every(isOfficial)
  )
}

type Policy = 'fill' | 'replaceEstimate' | 'official' | 'measurement' | 'recompute' | 'override'
type Entry = {
  value: number | string | null
  status: string
  sources: string[]
  sourceCategory?: SourceCategory
  formula?: string
}

// The caller selects the priority of its source, independently of the value's publication status.
export function writeSpec(g: GPU, key: string, entry: Entry, policy: Policy = 'fill') {
  const { value, status, sources, sourceCategory, formula } = entry
  const current = currentValue(g, key)
  const previous = g.state[key]
  switch (policy) {
    case 'fill':
      if (current != null || previous === 'not_applicable') return false
      break
    case 'replaceEstimate':
      if (previous === 'not_applicable' || (current != null && previous !== 'derived')) return false
      break
    case 'official':
      if (previous === 'not_applicable' || valueIsOfficial(g, key)) return false
      break
    case 'recompute':
      if (previous === 'published' && valueIsOfficial(g, key)) return false
      break
    case 'measurement':
      if (g.modded || previous === 'not_applicable' || (previous === 'published' && valueIsOfficial(g, key)))
        return false
      break
    case 'override':
      // Explicit corrections from ordered catalogs or recomputation of a dependent field.
      break
  }
  if (value === null && (status !== 'not_applicable' || current != null))
    throw Error('无效空值 ' + g.id + ' ' + key)
  if (key === 'codename') {
    if (g.codenames.join(' / ') !== value) throw Error('核心代号不一致 ' + g.id)
  } else if (typeof value === 'string') {
    ;(g.attrs ??= {})[key] = value
  } else if (value !== null) {
    if (!Number.isFinite(value)) throw Error('无效规格 ' + g.id + ' ' + key)
    g.values[key] = value
  }
  // Recomputed fields follow the original listings in the JSON export.
  if (policy === 'recompute') delete g.state[key]
  g.state[key] = status
  g.evidence[key] = [...new Set(sources)]
  const category =
    value === null ? undefined : (sourceCategory ?? classifySource({ status, urls: g.evidence[key], value }))
  if (g.sourceCategories) {
    if (category) g.sourceCategories[key] = category
    else delete g.sourceCategories[key]
  }
  if (formula) (g.calculations ??= {})[key] = formula
  else if (g.calculations) delete g.calculations[key]
  return true
}

export function inputSources(g: GPU, inputs: string[], source?: string) {
  return [...(source ? [source] : []), ...inputs.flatMap((key) => g.evidence[key] ?? [])]
}
