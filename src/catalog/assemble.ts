import { isModded } from './editions'
import { Status } from './status'
import { say } from '../i18n/messages'
import { at } from '../lib/at'
import { amdSpecs } from './amdSpecs'
import { architecture } from './architectures'
import { inspectField } from './audit'
import { memoryTypes, originals, standard, type GPU } from './baseCards'
import { describeCards, shortenNames } from './cardDetail'
import { nameMemoryVersions } from './memoryVersions'
import { applyChipSpecs } from './chipSpecs'
import { completeSpecs } from './completeSpecs'
import { dSeriesTf32Ids, sharedFp32Ids } from './derivedPeaks'
import { isAttribute, isMetric, visibleKeys, type ByField, type Metric } from './fields'
import { entriesOf } from '../lib/keys'
import { intelSpecs } from './intelSpecs'
import { legacySpecs } from './legacySpecs'
import { resolveSource, resolveSources } from './links'
import { measuredSpecs } from './measuredSpecs'
import { moddedCards, originalByMod } from './moddedCards'
import { inGroup } from './modelPatterns'
import { capabilityOf, nvidiaRules, ratesOf } from './nvidia'
import { preferOfficial } from './officialSpecs'
import { boardOverrides } from './productSpecs'
import { renderingEvidence } from './rendering'
import { inputSources, setCategory, writeSpec, Policy } from './specWriter'
import { tensorSpecs } from './tensorSpecs'
import { unlockedCards } from './unlockedCards'
import { videoOutputFor } from './videoOutputs'

export type { GPU }
export { dSeriesTf32Ids, sharedFp32Ids }

const limited: Record<string, { baseId: string; inherit?: boolean }> = nvidiaRules.limited
const sameClockNames = new RegExp(nvidiaRules.sameClock)
const sameClockSource = resolveSource(nvidiaRules.sameClockSource)

function enrich(g: GPU) {
  const attrs: ByField<string> = {}
  const type = memoryTypes.get(g.id)
  const entries = boardOverrides(g.id)
  // Preserve the export order when the source table supplies calculations.
  if (Object.values(entries).some((row) => row[3])) g.calculations ??= {}
  g.attrs = attrs
  if (type)
    writeSpec(g, 'memory_type', {
      value: type,
      status: at(g.state, 'memory_gb'),
      sources: g.evidence.memory_gb ?? [],
    })
  for (const [k, [v, status, sourceIds, formula]] of entriesOf(entries)) {
    let value: string | number
    if (k === 'codename') value = String(v)
    else if (isAttribute(k))
      value =
        k === 'cc' || k === 'pcie'
          ? Number(v).toFixed(1)
          : k === 'process' && /^\d+$/.test(String(v))
            ? v + ' nm'
            : String(v)
    else if (isMetric(k) && typeof v === 'number') value = v
    else throw Error('未知规格 ' + k)
    writeSpec(
      g,
      k,
      {
        value,
        status,
        sources: resolveSources(sourceIds),
        formula: formula ? String(formula) : undefined,
      },
      Policy.override,
    )
  }
  if (!type && attrs.memory_type) g.mem += ' ' + attrs.memory_type
  if (entries.memory_type) g.explicitMemoryType = true
  applyChipSpecs(g)
  preferOfficial(g)
  return g
}
function addOutputs(g: GPU) {
  const render = renderingEvidence(g)
  g.gameRendering = render.status
  g.gameRenderingReason = render.reason
  g.gameRenderingSource = render.source
  const { output, source } = videoOutputFor(g)
  g.videoOutput = output
  g.videoOutputSource = source
}
function addLimitedTf32(g: GPU) {
  const base = isModded(g) ? originalByMod.get(g.id) : g
  const limit = base && limited[base.id]
  if (!limit) return
  const standardCard = originals.get(limit.baseId)!
  const { aiTops, ratio } = ratesOf(base)
  const divisor = ratio(aiTops!.field)
  if (base.values.ai_tops == null) return
  const written = writeSpec(
    g,
    'tf32',
    {
      value: +(base.values.ai_tops / divisor).toFixed(1),
      status: Status.derived,
      sources: [
        ...at(base.evidence, 'ai_tops'),
        ...at(standardCard.evidence, 'ai_tops'),
        ...at(standardCard.evidence, 'tf32'),
        ...(isModded(g) ? at(g.evidence, 'memory_gb') : []),
      ],
      formula: say('formula.geforceRatio', base.name, base.values.ai_tops!, divisor),
    },
    Policy.replaceEstimate,
  )
  if (!written) return
  dSeriesTf32Ids.add(g.id)
}
// Compare dense TF32 and FP32 at the same clock, after mobile clock corrections.
// Both peaks share one source category, because these GeForce cards run them at the same rate.
function matchSameClock(g: GPU) {
  if (g.category !== 'consumer' || !sameClockNames.test(g.name) || inGroup(g, 'restricted')) return
  if (!architecture(g.arch).sameClock) return
  if (g.values.fp32 != null) {
    const category =
      g.sourceCategories.fp32 === 'official' || g.sourceCategories.tf32 === 'official'
        ? 'official'
        : g.sourceCategories.fp32
    writeSpec(
      g,
      'tf32',
      {
        value: g.values.fp32,
        status: Status.same_clock,
        sources: [...at(g.evidence, 'fp32'), sameClockSource],
      },
      Policy.replaceEstimate,
    )
    if (g.values.tf32 === g.values.fp32 && category) {
      setCategory(g, 'tf32', category)
      setCategory(g, 'fp32', category)
    }
  } else if (g.values.tf32 != null) {
    const category = g.sourceCategories.tf32
    const written = writeSpec(
      g,
      'fp32',
      {
        value: g.values.tf32,
        status: Status.same_clock,
        sources: [...at(g.evidence, 'tf32'), sameClockSource],
      },
      Policy.replaceEstimate,
    )
    if (written && category) setCategory(g, 'fp32', category)
  }
}
/** Repeats a calculation whose input has changed since, with the sources that the input has now. */
function recalculate(g: GPU, key: Metric, input: Metric, factor: number, link: 'sparse' | 'paper') {
  const formula = at(g.calculations!, key)
  const source = resolveSource(at(capabilityOf(g)!.sources, link))
  writeSpec(
    g,
    key,
    {
      value: +(g.values[input]! * factor).toFixed(6),
      status: Status.derived,
      sources: inputSources(g, [input, 'cc'], source),
      formula,
    },
    Policy.override,
  )
}
function refreshSparseTf32(g: GPU) {
  if (g.calculations?.tf32_sparse === say('formula.sparse'))
    recalculate(g, 'tf32_sparse', 'tf32', 2, 'sparse')
}
// Equal BF16 and FP16 peaks share the official category of either one.
function shareOfficialCategory(g: GPU) {
  const { values, sourceCategories } = g
  if (values.fp16_acc32 == null || values.fp16_acc32 !== values.bf16_acc32) return
  if (sourceCategories.fp16_acc32 === 'official' || sourceCategories.bf16_acc32 === 'official')
    for (const k of ['fp16_acc32', 'bf16_acc32'] as const) setCategory(g, k, 'official')
}
function inheritFp32(g: GPU) {
  const limit = limited[g.id]
  if (!limit?.inherit) return
  const standard = originals.get(limit.baseId)!
  sharedFp32Ids.add(g.id)
  writeSpec(
    g,
    'fp32',
    {
      value: at(standard.values, 'fp32'),
      status: Status.derived,
      sources: at(standard.evidence, 'fp32'),
      formula: say('formula.sharedFp32', standard.name),
    },
    Policy.override,
  )
  const { fp64 } = capabilityOf(g)!
  if (fp64 && g.calculations?.fp64 === say('formula.officialFp64', fp64))
    recalculate(g, 'fp64', 'fp32', 1 / fp64, 'paper')
}
// Runs after the last correction, so replaced evidence cannot leak into exports.
function collectSources(g: GPU) {
  g.sources = [...new Set(Object.values(g.evidence).flat())]
}
// The lists show this label without loading the audit rules.
function labelBlanks(g: GPU) {
  const blank = visibleKeys.filter((k) => g.values[k] == null)
  if (blank.length) g.missing = Object.fromEntries(blank.map((k) => [k, inspectField(g, k).label]))
}

export const gpus: GPU[] = [...standard.map(enrich), ...moddedCards().map(enrich)]
  .map(legacySpecs)
  .map(completeSpecs)
  .map(amdSpecs)
  .map(intelSpecs)
  .map(tensorSpecs)
  .map(measuredSpecs)
// Each step reads what the earlier ones wrote on every card.
for (const step of [
  addOutputs,
  addLimitedTf32,
  matchSameClock,
  refreshSparseTf32,
  shareOfficialCategory,
  inheritFp32,
])
  gpus.forEach(step)
gpus.push(...unlockedCards(gpus))
for (const step of [collectSources, labelBlanks]) gpus.forEach(step)
shortenNames(gpus)
describeCards(gpus)
nameMemoryVersions(gpus)
