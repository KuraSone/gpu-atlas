import { keysOf, entriesOf } from '../lib/keys'
import type { Field } from './fields'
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

const untested: Field[] = ['fp16_sparse', 'bf16_sparse', 'tf32_sparse', 'fp8_sparse']
type Test = { kind: string; source: string; results: Partial<Record<keyof typeof unlockedPeaks, number[]>> }

function measured({ kind, results }: Test, k: keyof typeof unlockedPeaks) {
  const result = results[k]
  if (!result) return ''
  return say(kind === 'issue' ? 'unlocked.issue' : 'unlocked.gemm', unlockedPeaks[k], ...result)
}

function without(g: GPU, keys: Field[]) {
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
  const keys = keysOf(unlockedPeaks)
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

// Fields that described the other chips of the original, or its own disabled units.
const replaced: Field[] = ['codename', 'cc', 'tensor_gen', 'process', 'die', 'transistors', 'vendor_tensor']

type CoreRow = {
  baseId: string
  /** A card with the same chip, for an original without any tensor cores of its own. */
  referenceId?: string
  chip: string
  specs: { cuda_cores: number; sm: number; power_w?: number }
  /** The first measurement was already made without the half-speed limit. */
  fullRateBefore?: boolean
  tests: Partial<Record<'fp32' | keyof typeof unlockedPeaks, number[]>>
  sources: string[]
}

/** A card whose maker disabled part of its chip. The model has the ratios between the peaks. */
function unlockedCoreCard(row: CoreRow, base: GPU, model: GPU): GPU {
  const { chip, specs, tests } = row
  const reports = resolveSources(row.sources)
  const otherChip = base.codenames.join() !== chip
  const g: GPU = {
    ...structuredClone(base),
    id: [base.id, chip.toLowerCase(), 'unlocked-cores'].join('-'),
    unlocked: base.id,
    unlockedCores: true,
    name: [base.name, ...(otherChip ? [chip] : []), '核心' + filters.version.unlocked].join(' '),
    codenames: [chip],
  }
  without(g, [...replaced, ...keysOf(g.values).filter((k) => k.endsWith('_sparse'))])
  if (model !== base) without(g, ['l2'])
  writeSpec(g, 'codename', { value: chip, status: 'reference', sources: reports }, 'override')
  applyChipSpecs(g)
  for (const [k, value] of entriesOf(specs))
    writeSpec(g, k, { value, status: 'reference', sources: reports }, 'override')
  const test = (k: Field) => {
    const result = tests[k as keyof typeof tests]
    const label = k === 'fp32' ? 'FP32' : unlockedPeaks[k as keyof typeof unlockedPeaks]
    return result
      ? say(row.fullRateBefore ? 'unlocked.coresTestFullRate' : 'unlocked.coresTest', label, ...result)
      : ''
  }
  const derive = (k: Field, value: number, formula: string, source: GPU, field = k) => {
    const faster = (tests[k as keyof typeof tests]?.[1] ?? 0) > value
    writeSpec(
      g,
      k,
      {
        value: +value.toFixed(3),
        status: 'derived',
        sources: [...reports, ...at(source.evidence, field)],
        formula: formula + test(k) + (faster ? say('unlocked.coresClock') : ''),
      },
      'override',
    )
  }
  const clock = at(base.values, 'boost_mhz')!
  const fp32 = (specs.cuda_cores * 2 * clock) / 1e6
  derive('fp32', fp32, say('unlocked.coresFp32', specs.cuda_cores, clock), base, 'boost_mhz')
  const modelFp32 = at(model.values, 'fp32')!
  const slower = Math.round(modelFp32 / at(model.values, 'fp64')!)
  derive('fp64', fp32 / slower, say('unlocked.coresFp64', slower, chip), model)
  for (const k of ['tensor', 'rt'] as const) {
    const units = model.values[k]
    if (units == null) continue
    const perSm = units / at(model.values, 'sm')!
    derive(k, specs.sm * perSm, say('unlocked.coresUnits', specs.sm, perSm), model)
  }
  for (const k of ['int8', 'int4', 'ai_tops', ...keysOf(unlockedPeaks)] as const) {
    const peak = model.values[k]
    if (peak == null) continue
    const limited = k in unlockedPeaks
    const ratio = Math.round(peak / modelFp32) * (limited ? 2 : 1)
    const formula = limited ? say('unlocked.coresRate', ratio) : say('unlocked.coresRatio', ratio, chip)
    derive(k, fp32 * ratio, formula, model)
  }
  g.notes = [
    otherChip ? say('unlocked.coresChip', chip, base.name) : '',
    say('unlocked.cores', at(base.values, 'cuda_cores')!, specs.cuda_cores),
    model !== base ? say('unlocked.coresEnabled') : base.values.tensor ? say('unlocked.coresFullRate') : '',
    specs.power_w ? say('unlocked.coresPower', specs.power_w) : '',
    say('unlocked.coresRisk'),
    ...keysOf(tests).map(test),
  ].join('')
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
    ...unlockedCores.map((row: CoreRow) =>
      unlockedCoreCard(row, card(row.baseId), card(row.referenceId ?? row.baseId)),
    ),
  ]
}
