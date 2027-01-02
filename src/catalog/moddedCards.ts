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
import { isMetric, metrics, type Field } from './fields'
import { entriesOf, keysOf } from '../lib/keys'
import { resolveSource } from './links'
import { modelRules } from './modelPatterns'
import { nvidiaRules, ratesOf, sparsePairs } from './nvidia'
import { writeSpec, Policy } from './specWriter'

const modded: Record<string, { source?: string; sparse?: boolean }> = nvidiaRules.modded
const computeMetrics = new Set<string>(fields.computeMetrics)
export const originalByMod = new Map<string, GPU>()

type Mod = (typeof mods)[number]
/** The documents that a modified card rests on. */
function sourcesOf(m: Mod) {
  const optional = (id?: string) => (id ? [resolveSource(id)] : [])
  return {
    card: resolveSource(m.source),
    specs: optional(m.specSource),
    reference: optional(m.referenceSource),
    clock: optional(m.clockSource),
  }
}
type ModSources = ReturnType<typeof sourcesOf>

/** The card before anything is known of it but its chip. */
function blankCard(m: Mod, base: GPU): GPU {
  const { codename } = base.sourceCategories
  const name = m.label ?? base.name.replace(modelRules.founders, '')
  return {
    ...base,
    calculations: undefined,
    form: base.form === Form.SXM ? Form.PCIe : Form.desktop,
    id: base.id + '-mod-' + m.to,
    edition: { kind: 'modded' },
    name: name + ' ' + m.to + 'GB ' + filters.version.mod,
    mem: [m.to + ' GB', m.type].filter(Boolean).join(' '),
    values: Object.fromEntries(keysOf(metrics).map((k) => [k, null])),
    state: {},
    sourceCategories: codename ? { codename } : {},
    evidence: { codename: at(base.evidence, 'codename') },
    sources: [],
    notes: m.note + ' ' + say('modded.starred'),
  }
}

/** The chip keeps its units and, at the same clock, its peaks. */
function copyOriginal(card: GPU, m: Mod, base: GPU, { card: source, reference, clock }: ModSources) {
  const scale = m.referenceFP32 ? m.referenceFP32 / base.values.fp32! : 1
  for (const k of keysOf(metrics)) {
    const value = base.values[k]
    if (value == null) continue
    if (computeMetrics.has(k) || k.endsWith('_sparse'))
      writeSpec(card, k, {
        value: value * scale,
        status: Status.derived,
        sources: [source, ...reference, ...clock, ...at(base.evidence, k)],
      })
    else if (k === 'cuda_cores')
      writeSpec(card, k, {
        value,
        status: Status.reference,
        sources: [source, ...at(base.evidence, k)],
      })
  }
}

/** What the workshops and their buyers tell of the card. */
function writeReports(card: GPU, m: Mod, { card: source, specs }: ModSources) {
  for (const [k, value] of entriesOf({ memory_gb: m.to, bandwidth_GBps: m.bandwidth }))
    if (value != null) writeSpec(card, k, { value, status: Status.reference, sources: [source] })
  for (const [sources, fields] of [
    [[source], m.fields],
    [specs, m.specs],
  ] as const)
    for (const [k, value] of Object.entries(fields ?? {})) {
      if (!sources.length || typeof value !== 'number' || !isMetric(k)) throw Error('无效改装规格 ' + k)
      writeSpec(card, k, { value, status: Status.reference, sources: [...sources] }, Policy.override)
    }
}

/** What follows from the original and from the reports. */
function estimateRest(card: GPU, m: Mod, base: GPU, { card: source, reference }: ModSources) {
  const { values, evidence } = card
  const estimate = (k: Field, value: number, refs: string[]) =>
    writeSpec(card, k, { value, status: Status.derived, sources: [...refs, source] }, Policy.override)
  // Board ratings take precedence over module or laptop reference limits.
  if (base.form !== Form.desktop)
    for (const k of ['bandwidth_GBps', 'power_w'] as const) {
      if (values[k] != null || base.values[k] == null) continue
      const measured = k === 'bandwidth_GBps' && reference.length
      estimate(k, base.values[k], measured ? reference : at(base.evidence, k))
    }
  const { modifiedSparse, modifiedSource } = architecture(base.arch)
  const paper = () => resolveSource(modifiedSource?.[base.category] ?? modifiedSource?.default ?? '')
  const mod = modded[m.baseId]
  if (mod) {
    if (mod.source)
      estimate('fp32', (values.cuda_cores! * values.boost_mhz! * 2) / 1e6, [
        ...at(evidence, 'cuda_cores'),
        ...at(evidence, 'boost_mhz'),
        resolveSource(mod.source),
      ])
    for (const [k, r] of entriesOf(ratesOf(base).dense))
      estimate(k, values.fp32! * r, [paper(), ...at(evidence, 'fp32')])
    if (mod.sparse) estimate('fp16_sparse', values.fp16_acc32! * 2, at(evidence, 'fp16_acc32'))
  }
  if (modifiedSparse)
    for (const [k, dense] of sparsePairs)
      if (values[k] == null && values[dense] != null)
        estimate(k, 2 * values[dense], [paper(), ...at(evidence, dense)])
}

/** Whether only the memory was changed, so that the card still runs as it was sold. */
function keepsPeaks({ values, state }: GPU, m: Mod, base: GPU) {
  return (
    base.form === Form.desktop &&
    !m.referenceFP32 &&
    base.values.fp32 != null &&
    values.cuda_cores === base.values.cuda_cores &&
    (values.boost_mhz == null || values.boost_mhz === base.values.boost_mhz) &&
    state.fp32 === Status.derived
  )
}

function modifiedCard(m: Mod): GPU {
  const base = originals.get(m.baseId)
  if (!base) throw Error('缺少原卡规格 ' + m.baseId)
  const card = blankCard(m, base)
  const sources = sourcesOf(m)
  originalByMod.set(card.id, base)
  if (m.type) memoryTypes.set(card.id, m.type)
  copyOriginal(card, m, base, sources)
  writeReports(card, m, sources)
  estimateRest(card, m, base, sources)
  if (keepsPeaks(card, m, base)) {
    writeSpec(
      card,
      'fp32',
      {
        value: base.values.fp32!,
        status: Status.derived,
        sources: [sources.card, ...at(base.evidence, 'fp32')],
      },
      Policy.replaceEstimate,
    )
    sharedFp32Ids.add(card.id)
  }
  return card
}
export const moddedCards = () => mods.map(modifiedCard)
