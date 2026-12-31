import { say } from '../i18n/messages'
import { at } from '../lib/at'
import display from '../../data/catalog/display.json'
import rates from '../../data/catalog/throughput.json'
import { amdSpecs } from './amdSpecs'
import { architecture } from './architectures'
import { inspectField } from './audit'
import { memoryTypes, originals, standard, type GPU } from './baseCards'
import { applyChipSpecs } from './chipSpecs'
import { completeSpecs } from './completeSpecs'
import { dSeriesTf32Ids, sharedFp32Ids } from './derivedPeaks'
import { attributes, metrics } from './fields'
import { intelSpecs } from './intelSpecs'
import { legacySpecs } from './legacySpecs'
import { resolveSources } from './links'
import { measuredSpecs } from './measuredSpecs'
import { moddedCards, originalByMod } from './moddedCards'
import { inGroup, modelPatterns } from './modelPatterns'
import { preferOfficial } from './officialSpecs'
import { boardOverrides, boardSourceCategories } from './productSpecs'
import { renderingEvidence } from './rendering'
import { writeSpec } from './specWriter'
import { tensorSpecs } from './tensorSpecs'
import { unlockedCards } from './unlockedCards'
import { videoOutputFor } from './videoOutputs'

export type { GPU }
export { dSeriesTf32Ids, sharedFp32Ids }

const limited: Record<string, { baseId: string; divisor: number; inherit?: boolean }> = rates.limited
const models = modelPatterns(rates.models)

function enrich(g: GPU) {
  const attrs: Record<string, string> = {}
  const type = memoryTypes.get(g.id)
  const entries = boardOverrides(g.id)
  const overrideCategories = boardSourceCategories(g.id)
  // Preserve the export order when the source table supplies calculations.
  if (Object.values(entries).some((row) => row[3])) g.calculations ??= {}
  g.attrs = attrs
  if (type)
    writeSpec(g, 'memory_type', {
      value: type,
      status: at(g.state, 'memory_gb'),
      sourceCategory: g.sourceCategories.memory_gb,
      sources: g.evidence.memory_gb ?? [],
    })
  for (const [k, [v, status, sourceIds, formula]] of Object.entries(entries)) {
    let value: string | number
    if (k === 'codename') value = String(v)
    else if (k in attributes)
      value =
        k === 'cc' || k === 'pcie'
          ? Number(v).toFixed(1)
          : k === 'process' && /^\d+$/.test(String(v))
            ? v + ' nm'
            : String(v)
    else if (k in metrics && typeof v === 'number') value = v
    else throw Error('未知规格 ' + k)
    writeSpec(
      g,
      k,
      {
        value,
        status: String(status),
        sourceCategory: overrideCategories[k],
        sources: resolveSources(sourceIds),
        formula: formula ? String(formula) : undefined,
      },
      'override',
    )
  }
  if (!type && attrs.memory_type) {
    g.detail = g.detail.replace(g.mem, g.mem + ' ' + attrs.memory_type)
    g.mem += ' ' + attrs.memory_type
  }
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
  const entry = videoOutputFor(g)
  g.videoOutput = entry?.output ?? '未核实'
  g.videoDefault = entry?.defaultMode
  g.videoOutputSource = entry?.source
}
function addLimitedTf32(g: GPU) {
  const base = g.modded ? originalByMod.get(g.id) : g
  const limit = base && limited[base.id]
  if (!limit) return
  const { baseId, divisor } = limit
  const standardCard = originals.get(baseId)!
  if (base.values.ai_tops == null) return
  const written = writeSpec(
    g,
    'tf32',
    {
      value: +(base.values.ai_tops / divisor).toFixed(1),
      status: 'derived',
      sources: [
        ...at(base.evidence, 'ai_tops'),
        ...at(standardCard.evidence, 'ai_tops'),
        ...at(standardCard.evidence, 'tf32'),
        ...(g.modded ? at(g.evidence, 'memory_gb') : []),
      ],
      formula: say('formula.geforceRatio', base.name, base.values.ai_tops!, divisor),
    },
    'replaceEstimate',
  )
  if (!written) return
  dSeriesTf32Ids.add(g.id)
}
// Compare dense TF32 and FP32 at the same clock, after mobile clock corrections.
// Both peaks share one source category, because these GeForce cards run them at the same rate.
function matchSameClock(g: GPU) {
  if (g.category !== 'consumer' || !models.sameClock.test(g.name) || inGroup(g, 'restricted')) return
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
        status: 'same_clock',
        sourceCategory: category,
        sources: [...at(g.evidence, 'fp32'), rates.paper],
      },
      'replaceEstimate',
    )
    if (g.values.tf32 === g.values.fp32 && category) {
      g.sourceCategories.tf32 = category
      g.sourceCategories.fp32 = category
    }
  } else if (g.values.tf32 != null) {
    writeSpec(
      g,
      'fp32',
      {
        value: g.values.tf32,
        status: 'same_clock',
        sourceCategory: g.sourceCategories.tf32,
        sources: [...at(g.evidence, 'tf32'), rates.paper],
      },
      'replaceEstimate',
    )
  }
}
// Equal BF16 and FP16 peaks share the official category of either one. CDNA 1 runs BF16 at half the FP16 rate.
function shareOfficialCategory(g: GPU) {
  if (g.arch === 'CDNA 1') return
  const { values, sourceCategories } = g
  if (values.fp16_acc32 == null || values.fp16_acc32 !== values.bf16_acc32) return
  if (sourceCategories.fp16_acc32 === 'official' || sourceCategories.bf16_acc32 === 'official')
    sourceCategories.fp16_acc32 = sourceCategories.bf16_acc32 = 'official'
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
      status: 'derived',
      sources: at(standard.evidence, 'fp32'),
      formula: say('formula.sharedFp32', standard.name),
    },
    'override',
  )
}
// Runs after the last correction, so replaced evidence cannot leak into exports.
function collectSources(g: GPU) {
  g.sources = [...new Set(Object.values(g.evidence).flat())]
}
// The lists show this label without loading the audit rules.
function labelBlanks(g: GPU) {
  const blank = display.visibleKeys.filter((k) => g.values[k] == null)
  if (blank.length) g.missing = Object.fromEntries(blank.map((k) => [k, inspectField(g, k).kind]))
}

export const gpus: GPU[] = [...standard.map(enrich), ...moddedCards().map(enrich)]
  .map(legacySpecs)
  .map(completeSpecs)
  .map(amdSpecs)
  .map(intelSpecs)
  .map(tensorSpecs)
  .map(measuredSpecs)
// Each step reads what the earlier ones wrote on every card.
for (const step of [addOutputs, addLimitedTf32, matchSameClock, shareOfficialCategory, inheritFp32])
  gpus.forEach(step)
gpus.push(...unlockedCards(gpus))
for (const step of [collectSources, labelBlanks]) gpus.forEach(step)
