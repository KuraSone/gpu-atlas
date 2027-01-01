import filters from '../../data/catalog/filters.json'
import unlocked from '../../data/sources/unlocked-gpus.json'
import unlockedCores from '../../data/sources/unlocked-cores.json'
import { say } from '../i18n/messages'
import { at } from '../lib/at'
import type { GPU } from './baseCards'
import { unlockedPeaks } from './derivedPeaks'
import { applyChipSpecs } from './chipSpecs'
import { resolveSource, resolveSources } from './links'
import { modelRules } from './modelPatterns'
import { writeSpec } from './specWriter'

const untested = ['fp16_sparse', 'bf16_sparse', 'tf32_sparse', 'fp8_sparse']
type Test = { kind: string; source: string; results: Partial<Record<keyof typeof unlockedPeaks, number[]>> }

function measured({ kind, results }: Test, k: keyof typeof unlockedPeaks) {
  const result = results[k]
  if (!result) return ''
  return say(kind === 'issue' ? 'unlocked.issue' : 'unlocked.gemm', unlockedPeaks[k], ...result)
}

function without(g: GPU, keys: string[]) {
  for (const k of keys) {
    if (k in g.values) g.values[k] = null
    for (const map of [g.attrs, g.state, g.evidence, g.sourceCategories, g.calculations]) delete map?.[k]
  }
}

function unlockedCard({ baseId, tests }: { baseId: string; tests: Test[] }, base: GPU): GPU {
  const g: GPU = {
    ...structuredClone(base),
    id: baseId + '-unlocked',
    unlocked: baseId,
    name: base.name.replace(modelRules.founders, '') + ' ' + filters.version.unlocked,
  }
  const keys = Object.keys(unlockedPeaks) as (keyof typeof unlockedPeaks)[]
  for (const k of keys) {
    const peak = base.values[k]
    if (peak == null) continue
    const proofs = tests.filter(({ results }) => results[k])
    writeSpec(
      g,
      k,
      {
        value: +(peak * 2).toFixed(3),
        status: 'derived',
        sources: [
          ...at(base.evidence, k),
          ...(proofs.length ? proofs : tests).map(({ source }) => resolveSource(source)),
        ],
        formula: say('unlocked.peak', peak) + proofs.map((test) => measured(test, k)).join(''),
      },
      'override',
    )
  }
  without(g, untested)
  g.notes = say('unlocked.about') + tests.flatMap((test) => keys.map((k) => measured(test, k))).join('')
  return g
}

// Fields that described the smaller chips or the disabled units of the original.
const replaced = ['codename', 'cc', 'tensor_gen', 'process', 'die', 'transistors', 'vendor_tensor', 'l2']

/** A card whose maker disabled part of a larger chip. The reference card has all of that chip. */
function unlockedCoreCard(row: (typeof unlockedCores)[number], base: GPU, reference: GPU): GPU {
  const { chip, specs, tests } = row
  const reports = resolveSources(row.sources)
  const g: GPU = {
    ...structuredClone(base),
    id: base.id + '-unlocked',
    unlocked: base.id,
    unlockedCores: true,
    name: [base.name, chip, filters.version.unlocked].join(' '),
    codenames: [chip],
  }
  without(g, replaced)
  writeSpec(g, 'codename', { value: chip, status: 'reference', sources: reports }, 'override')
  applyChipSpecs(g)
  for (const [k, value] of Object.entries(specs))
    writeSpec(g, k, { value, status: 'reference', sources: reports }, 'override')
  const derive = (k: string, value: number, formula: string, sources: string[]) =>
    writeSpec(
      g,
      k,
      { value: +value.toFixed(3), status: 'derived', sources: [...reports, ...sources], formula },
      'override',
    )
  const tested = (k: keyof typeof tests, label: string) => say('unlocked.coresTest', label, ...tests[k])
  for (const k of ['tensor', 'rt'])
    derive(
      k,
      at(reference.values, k)!,
      say('unlocked.coresUnits', reference.name, specs.sm),
      at(reference.evidence, k),
    )
  const clock = at(base.values, 'boost_mhz')!
  const fp32 = (specs.cuda_cores * 2 * clock) / 1e6
  const clockSources = at(base.evidence, 'boost_mhz')
  derive(
    'fp32',
    fp32,
    say('unlocked.coresFp32', specs.cuda_cores, clock) + tested('fp32', 'FP32'),
    clockSources,
  )
  derive('fp64', fp32 / 32, say('unlocked.coresFp64'), clockSources)
  derive('fp16_acc32', fp32 * 8, say('unlocked.coresFp16') + tested('fp16_acc32', 'FP16'), clockSources)
  for (const k of ['int8', 'int4'])
    derive(
      k,
      fp32 * Math.round(at(reference.values, k)! / at(reference.values, 'fp32')!),
      say('unlocked.coresRatio', reference.name),
      at(reference.evidence, k),
    )
  derive('ai_tops', at(g.values, 'int8')!, say('unlocked.coresTops'), at(reference.evidence, 'int8'))
  g.notes = say(
    'unlocked.cores',
    chip,
    base.name,
    at(base.values, 'cuda_cores')!,
    specs.cuda_cores,
    specs.power_w,
  )
  return g
}

/** Software changes a finished card, so this runs on the completed originals. */
export function unlockedCards(gpus: GPU[]) {
  const card = (id: string) => {
    const g = gpus.find((g) => g.id === id)
    if (!g) throw Error('缺少原卡规格 ' + id)
    return g
  }
  return [
    ...unlocked.map((row) => unlockedCard(row, card(row.baseId))),
    ...unlockedCores.map((row) => unlockedCoreCard(row, card(row.baseId), card(row.referenceId))),
  ]
}
