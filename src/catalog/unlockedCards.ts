import filters from '../../data/catalog/filters.json'
import unlocked from '../../data/sources/unlocked-gpus.json'
import { say } from '../i18n/messages'
import { at } from '../lib/at'
import type { GPU } from './baseCards'
import { unlockedPeaks } from './derivedPeaks'
import { resolveSource } from './links'
import { modelRules } from './modelPatterns'
import { writeSpec } from './specWriter'

const untested = ['fp16_sparse', 'bf16_sparse', 'tf32_sparse', 'fp8_sparse']
type Test = { kind: string; source: string; results: Partial<Record<keyof typeof unlockedPeaks, number[]>> }

function measured({ kind, results }: Test, k: keyof typeof unlockedPeaks) {
  const result = results[k]
  if (!result) return ''
  return say(kind === 'issue' ? 'unlocked.issue' : 'unlocked.gemm', unlockedPeaks[k], ...result)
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
  for (const k of untested) {
    g.values[k] = null
    for (const map of [g.state, g.evidence, g.sourceCategories, g.calculations]) delete map?.[k]
  }
  g.notes = say('unlocked.about') + tests.flatMap((test) => keys.map((k) => measured(test, k))).join('')
  return g
}

/** Software changes a finished card, so this runs on the completed originals. */
export const unlockedCards = (gpus: GPU[]) =>
  unlocked.map((row) => {
    const base = gpus.find((g) => g.id === row.baseId)
    if (!base) throw Error('缺少原卡规格 ' + row.baseId)
    return unlockedCard(row, base)
  })
