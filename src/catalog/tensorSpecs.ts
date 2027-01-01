import { at } from '../lib/at'
import { architecture } from './architectures'
import { lacksTensor } from './tensorSupport'
import { writeSpec } from './specWriter'
import { chips } from './chipSpecs'
import data from '../../data/catalog/tensor.json'
import overrides from '../../data/sources/tensor-overrides.json'
import { resolveSource, resolveSources } from './links'
import { volta } from './nvidiaDocs'
import type { GPU } from './data'
import { isNvidia } from './vendors'

const { compare, mx } = data.sources
const sources: Record<string, string> = data.sources
const noLink: Record<string, string> = Object.fromEntries(
  Object.entries(overrides.noBridge).map(([id, link]) => [id, resolveSource(link)]),
)
function noBridge(g: GPU): string | undefined {
  if (noLink[g.id]) return noLink[g.id]
  const chip = g.codenames[0]
  for (const rule of data.bridgeRules) {
    if (rule.architectures && !rule.architectures.includes(g.arch)) continue
    if (rule.productIds && !rule.productIds.includes(g.id)) continue
    if (rule.excludedIds?.includes(g.id) || rule.exceptForm === g.form || rule.exceptChip === chip) continue
    if (rule.category && rule.category !== g.category) continue
    if (rule.form && rule.form !== g.form) continue
    if (rule.chipSource) {
      const source = chip && chips[chip]?.noLinkSource
      if (source) return source
      continue
    }
    if (rule.input) return g.evidence[rule.input]?.[0]
    if (rule.source) return sources[rule.source]
  }
}

export function tensorSpecs(g: GPU) {
  if (g.modded || g.form === 'console' || !isNvidia(g)) return g
  const { values: v, state, evidence, arch, form, category } = g
  function rate(k: string, n: number, url: string | undefined, why?: string, refs: string[] = []) {
    if (n > 0 && url)
      writeSpec(g, k, {
        value: n,
        status: why ? 'derived' : 'published',
        sources: [url, ...refs],
        formula: why,
      })
  }
  function na(k: string, url: string) {
    if (v[k] == null && g.attrs?.[k] == null)
      writeSpec(g, k, { value: null, status: 'not_applicable', sources: [url] }, 'override')
  }

  function applyRatings(field: string, fromEvidence = false) {
    for (const entry of overrides.ratings) {
      if (entry.field !== field || (entry.source === 'vendor_tensor') !== fromEvidence) continue
      if (!entry.productIds.includes(g.id)) continue
      const url = entry.source === 'vendor_tensor' ? evidence.vendor_tensor?.[0] : resolveSource(entry.source)
      rate(entry.field, entry.value, url, entry.reason, entry.refs ? resolveSources(entry.refs) : undefined)
    }
  }
  applyRatings('nvlink')
  if (v.nvlink == null) {
    const url = noBridge(g)
    if (url) na('nvlink', url)
  }
  if (lacksTensor(g)) {
    const source = architecture(arch).lacks?.includes('tensor')
      ? volta
      : category === 'consumer'
        ? compare
        : data.sources.quadroMobile
    for (const k of ['ai_tops', 'tensor', 'vendor_tensor']) na(k, source)
  }
  if (data.uncertainIds.includes(g.id)) {
    for (const k of data.uncertainFields) evidence[k] = [mx, ...(evidence.cuda_cores ?? [])]
  }
  applyRatings('ai_tops')
  const skipHeadline = data.excludedHeadlineIds.includes(g.id)
  if (skipHeadline)
    evidence.vendor_tensor = evidence.ai_tops = [data.sources.adaException, ...at(evidence, 'fp8_sparse')]
  for (const rule of data.derivedTops) {
    if (!rule.architectures.includes(arch) || (rule.excludeHeadline && skipHeadline)) continue
    if (rule.form && form !== rule.form) continue
    if (rule.category && category !== rule.category && form !== rule.alternateForm) continue
    if (rule.requireTensor && (!v.tensor || data.excludedTensorPeakIds.includes(g.id))) continue
    const value = v[rule.input]
    if (!value) continue
    const refs = at(evidence, rule.input)
    rate('ai_tops', value, rule.source ? sources[rule.source] : refs[0], rule.formula, refs)
  }
  applyRatings('ai_tops', true)
  function headline(value: string, urls?: string[]) {
    if (urls?.length) writeSpec(g, 'vendor_tensor', { value, status: 'published', sources: urls })
  }

  for (const entry of overrides.headlines) {
    if (entry.productIds.includes(g.id)) headline(entry.value, resolveSources(entry.sources))
  }
  // Retain only directly published, sourced Tensor ratings. Never promote a derived peak.
  if (!skipHeadline) {
    for (const [k, label] of data.formats as [string, string][]) {
      if (v[k] && state[k] === 'published' && evidence[k]?.some((u) => /\.nvidia\.(com|cn)\//.test(u))) {
        const detail = category === 'consumer' && k !== 'fp4_sparse' ? ' (FP32 accumulate)' : ''
        headline(label + detail + ' ' + v[k] + ' TFLOPS', evidence[k])
        break
      }
    }
  }
  return g
}
