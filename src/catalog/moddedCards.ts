import { Status } from './status'
import { Form } from './forms'
import { say } from '../i18n/messages'
import fields from '../../data/catalog/fields.json'
import filters from '../../data/catalog/filters.json'
import mods from '../../data/sources/modded-gpus.json'
import { at } from '../lib/at'
import { architecture } from './architectures'
import { memoryTypes, originals, type GPU } from './baseCards'
import { sharedFp32Ids } from './derivedPeaks'
import { isMetric, metrics, type ByField, type Field } from './fields'
import { entriesOf, keysOf } from '../lib/keys'
import { resolveSource } from './links'
import { modelRules } from './modelPatterns'
import { nvidiaRules, ratesOf, sparsePairs } from './nvidia'
import { writeSpec, Policy } from './specWriter'

const modded: Record<string, { source?: string; sparse?: boolean }> = nvidiaRules.modded
const computeMetrics = new Set<string>(fields.computeMetrics)
export const originalByMod = new Map<string, GPU>()

function modifiedCard(m: (typeof mods)[number]): GPU {
  const base = originals.get(m.baseId)
  if (!base) throw Error('缺少原卡规格 ' + m.baseId)
  const modSource = resolveSource(m.source)
  const modSpecSource = m.specSource ? resolveSource(m.specSource) : undefined
  const modReferenceSource = m.referenceSource ? resolveSource(m.referenceSource) : undefined
  const modClockSource = m.clockSource ? resolveSource(m.clockSource) : undefined
  const origin = base.form
  const name =
    (m.label ?? base.name.replace(modelRules.founders, '')) + ' ' + m.to + 'GB ' + filters.version.mod
  const mem = [m.to + ' GB', m.type].filter(Boolean).join(' ')
  const values: ByField<number | null> = {},
    state: GPU['state'] = {},
    sourceCategories: GPU['sourceCategories'] = base.sourceCategories.codename
      ? { codename: base.sourceCategories.codename }
      : {},
    evidence: GPU['evidence'] = { codename: at(base.evidence, 'codename') }
  const id = base.id + '-mod-' + m.to
  originalByMod.set(id, base)
  if (m.type) memoryTypes.set(id, m.type)
  const card: GPU = {
    ...base,
    calculations: undefined,
    form: origin === Form.SXM ? Form.PCIe : Form.desktop,
    id,
    edition: { kind: 'modded' },
    name,
    mem,
    values,
    state,
    sourceCategories,
    evidence,
    sources: [],
  }
  for (const k of keysOf(metrics)) {
    values[k] = null
    if (k === 'memory_gb' || k === 'bandwidth_GBps') {
      const value = k === 'memory_gb' ? m.to : m.bandwidth
      if (value != null) writeSpec(card, k, { value, status: Status.reference, sources: [modSource] })
    } else if ((computeMetrics.has(k) || k.endsWith('_sparse')) && base.values[k] != null) {
      const scale = m.referenceFP32 ? m.referenceFP32 / base.values.fp32! : 1
      const value = scale === 1 ? base.values[k] : Number((base.values[k] * scale).toFixed(3))
      writeSpec(card, k, {
        value,
        status: Status.derived,
        sources: [
          modSource,
          ...(modReferenceSource ? [modReferenceSource] : []),
          ...(modClockSource ? [modClockSource] : []),
          ...at(base.evidence, k),
        ],
      })
    } else if (k === 'cuda_cores' && base.values[k] != null) {
      writeSpec(card, k, {
        value: base.values[k],
        status: Status.reference,
        sources: [modSource, ...at(base.evidence, k)],
      })
    }
  }
  for (const [source, fields] of [
    [modSource, m.fields],
    [modSpecSource, m.specs],
  ] as const) {
    if (!fields) continue
    for (const [k, v] of Object.entries(fields)) {
      if (!source || typeof v !== 'number' || !isMetric(k)) throw Error('无效改装规格 ' + k)
      writeSpec(card, k, { value: v, status: Status.reference, sources: [source] }, Policy.override)
    }
  }
  function estimate(k: Field, v: number, refs: string[]) {
    writeSpec(
      card,
      k,
      { value: Number(v.toFixed(3)), status: Status.derived, sources: [...refs, modSource] },
      Policy.override,
    )
  }
  // Board ratings take precedence over module or laptop reference limits.
  if (origin !== Form.desktop) {
    for (const k of ['bandwidth_GBps', 'power_w'] as const) {
      if (values[k] != null || base.values[k] == null) continue
      estimate(
        k,
        base.values[k],
        k === 'bandwidth_GBps' && modReferenceSource ? [modReferenceSource] : at(base.evidence, k),
      )
    }
  }
  const { modifiedFP64, modifiedSparse, modifiedSource } = architecture(base.arch)
  const paper = () => resolveSource(modifiedSource?.[base.category] ?? modifiedSource?.default ?? '')
  const mod = modded[m.baseId]
  if (mod) {
    let peak = values.fp32!
    let refs = at(evidence, 'fp32')
    if (mod.source) {
      peak = (values.cuda_cores! * values.boost_mhz! * 2) / 1e6
      refs = [...at(evidence, 'cuda_cores'), ...at(evidence, 'boost_mhz'), resolveSource(mod.source)]
      estimate('fp32', peak, refs)
    }
    for (const [k, r] of entriesOf(ratesOf(base).dense)) estimate(k, peak * r, [paper(), ...refs])
    if (mod.sparse) estimate('fp16_sparse', values.fp16_acc32! * 2, at(evidence, 'fp16_acc32'))
  }
  if (values.fp64 == null && values.fp32 != null && modifiedFP64) {
    estimate('fp64', values.fp32 / modifiedFP64, [
      resolveSource(nvidiaRules.modifiedFp64Source),
      ...at(evidence, 'fp32'),
    ])
  }
  if (modifiedSparse) {
    for (const [k, dense] of sparsePairs) {
      if (values[k] == null && values[dense] != null)
        estimate(k, 2 * values[dense], [paper(), ...at(evidence, dense)])
    }
  }
  if (
    origin === Form.desktop &&
    !m.referenceFP32 &&
    base.values.fp32 != null &&
    values.cuda_cores === base.values.cuda_cores &&
    (values.boost_mhz == null || values.boost_mhz === base.values.boost_mhz) &&
    state.fp32 === Status.derived
  ) {
    writeSpec(
      card,
      'fp32',
      { value: base.values.fp32, status: Status.derived, sources: [modSource, ...at(base.evidence, 'fp32')] },
      Policy.replaceEstimate,
    )
    sharedFp32Ids.add(id)
  }
  card.notes = m.note + ' ' + say('modded.starred')
  return card
}
export const moddedCards = () => mods.map(modifiedCard)
