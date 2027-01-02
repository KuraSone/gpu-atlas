import { isModded } from './editions'
import { Status } from './status'
import { Form } from './forms'
import type { Field, Metric } from './fields'
import { at } from '../lib/at'
import { architecture } from './architectures'
import { fitsCard, type CardMatch } from './cardRules'
import { lacksTensor } from './tensorSupport'
import { noteSources, writeSpec, Policy } from './specWriter'
import { chips } from './chipSpecs'
import data from '../../data/catalog/tensor.json'
import overrides from '../../data/sources/tensor-overrides.json'
import { resolveSource, resolveSources } from './links'
import { nvidiaRules } from './nvidia'
import type { GPU } from './data'
import { isNvidia } from './vendors'

const sources = Object.fromEntries(
  Object.entries(data.sources).map(([name, link]) => [name, resolveSource(link)]),
) as Record<keyof typeof data.sources, string>
const { compare, mx } = sources
const sourceOf = (name: string) => at(sources as Record<string, string>, name)
const noLink: Record<string, string> = Object.fromEntries(
  Object.entries(overrides.noBridge).map(([id, link]) => [id, resolveSource(link)]),
)
type BridgeRule = CardMatch & { source?: string; input?: Metric; chipSource?: boolean }
const bridgeRules = data.bridgeRules as BridgeRule[]
type TopRule = CardMatch & {
  input: Metric
  source?: string
  formula: string
  excludeHeadline?: boolean
  requireTensor?: boolean
}
const derivedTops = data.derivedTops as TopRule[]
/** The document that shows a card without tensor cores. */
function noTensorSource({ arch, category }: GPU) {
  if (architecture(arch).lacks?.includes('tensor')) return resolveSource(nvidiaRules.noTensorSource)
  return category === 'consumer' ? compare : sources.quadroMobile
}
function noBridge(g: GPU): string | undefined {
  if (noLink[g.id]) return noLink[g.id]
  const chip = g.codenames[0]
  for (const rule of bridgeRules) {
    if (!fitsCard(rule, g)) continue
    if (rule.chipSource) {
      const source = chip && chips[chip]?.noLinkSource
      if (source) return source
      continue
    }
    if (rule.input) return g.evidence[rule.input]?.[0]
    if (rule.source) return sourceOf(rule.source)
  }
}

export function tensorSpecs(g: GPU) {
  if (isModded(g) || g.form === Form.console || !isNvidia(g)) return g
  const { values: v, state, evidence, category } = g
  function rate(k: Field, n: number, url: string | undefined, why?: string, refs: string[] = []) {
    if (n > 0 && url)
      writeSpec(g, k, {
        value: n,
        status: why ? Status.derived : Status.published,
        sources: [url, ...refs],
        formula: why,
      })
  }
  function na(k: Field, url: string) {
    if (v[k] == null && g.attrs?.[k] == null)
      writeSpec(g, k, { value: null, status: Status.not_applicable, sources: [url] }, Policy.override)
  }

  function applyRatings(field: Field, fromEvidence = false) {
    for (const entry of overrides.ratings) {
      if (entry.field !== field || (entry.source === 'vendor_tensor') !== fromEvidence) continue
      if (!entry.productIds.includes(g.id)) continue
      const url = entry.source === 'vendor_tensor' ? evidence.vendor_tensor?.[0] : resolveSource(entry.source)
      rate(field, entry.value, url, entry.reason, entry.refs ? resolveSources(entry.refs) : undefined)
    }
  }
  applyRatings('nvlink')
  if (v.nvlink == null) {
    const url = noBridge(g)
    if (url) na('nvlink', url)
  }
  if (lacksTensor(g)) {
    const source = noTensorSource(g)
    for (const k of ['ai_tops', 'tensor', 'vendor_tensor'] as const) na(k, source)
  }
  if (data.uncertainIds.includes(g.id)) {
    for (const k of data.uncertainFields as Field[]) noteSources(g, k, [mx, ...(evidence.cuda_cores ?? [])])
  }
  applyRatings('ai_tops')
  const skipHeadline = data.excludedHeadlineIds.includes(g.id)
  if (skipHeadline)
    for (const k of ['ai_tops', 'vendor_tensor'] as const)
      noteSources(g, k, [sources.adaException, ...at(evidence, 'fp8_sparse')])
  for (const rule of derivedTops) {
    if (!fitsCard(rule, g) || (rule.excludeHeadline && skipHeadline)) continue
    if (rule.requireTensor && (!v.tensor || data.excludedTensorPeakIds.includes(g.id))) continue
    const value = v[rule.input]
    if (!value) continue
    const refs = at(evidence, rule.input)
    rate('ai_tops', value, rule.source ? sourceOf(rule.source) : refs[0], rule.formula, refs)
  }
  applyRatings('ai_tops', true)
  function headline(value: string, urls?: string[]) {
    if (urls?.length) writeSpec(g, 'vendor_tensor', { value, status: Status.published, sources: urls })
  }

  for (const entry of overrides.headlines) {
    if (entry.productIds.includes(g.id)) headline(entry.value, resolveSources(entry.sources))
  }
  // Retain only directly published, sourced Tensor ratings. Never promote a derived peak.
  if (!skipHeadline) {
    for (const [k, label] of data.formats as [Metric, string][]) {
      if (v[k] && state[k] === Status.published && evidence[k]?.some((u) => /\.nvidia\.(com|cn)\//.test(u))) {
        const detail = category === 'consumer' && k !== 'fp4_sparse' ? ' (FP32 accumulate)' : ''
        headline(label + detail + ' ' + v[k] + ' TFLOPS', evidence[k])
        break
      }
    }
  }
  return g
}
