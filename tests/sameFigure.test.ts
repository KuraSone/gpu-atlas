import assert from 'node:assert/strict'
import { test } from 'vitest'
import { gpus } from '../src/catalog/assemble'
import { visibleKeys, type Metric } from '../src/catalog/fields'
import { inComputeLadder } from '../src/catalog/ladders'
import { formatRounded } from '../src/lib/round'
import { mergeRows, sameFigure } from '../src/catalog/sameFigure'

const ranked = (metric: Metric) => gpus.filter((g) => inComputeLadder(g) && g.values[metric] != null)
const rowsOf = (name: string, metric: Metric) =>
  mergeRows(ranked(metric), sameFigure(gpus, metric))
    .filter(({ g }) => g.name === name)
    .map(({ detail }) => detail)

test('cards that only differ in something else than the metric share a row', () => {
  assert.deepEqual(rowsOf('RTX 3060 Ti', 'tf32'), ['8 GB'])
  assert.deepEqual(rowsOf('RTX 3060', 'tf32'), ['8 / 12 GB'])
  assert.deepEqual(rowsOf('RTX 4060 Ti', 'tf32'), ['8 / 16 GB'])
  assert.equal(rowsOf('RTX 3060 Ti', 'bandwidth_GBps').length, 2)
  assert.equal(rowsOf('RTX 3060', 'memory_gb').length, 2)
  // The same peak in every form. The dialog tells them apart.
  assert.deepEqual(rowsOf('A100', 'tf32'), ['40 / 80 GB'])
  assert.deepEqual(rowsOf('RTX 4070', 'bf16_acc32'), ['12 GB'])
})

test('a shared row holds every card once, and no two rows look the same', () => {
  for (const metric of visibleKeys) {
    const cards = ranked(metric)
    const rows = mergeRows(cards, sameFigure(gpus, metric))
    assert.equal(rows.flatMap((row) => row.cards).length, cards.length)
    const seen = new Set<string>()
    for (const { g, cards, detail } of rows) {
      const label = g.name + ' · ' + detail
      assert(!seen.has(label), metric + ': ' + label)
      seen.add(label)
      assert(
        cards.every(
          (x) => x.name === g.name && formatRounded(x.values[metric]!) === formatRounded(g.values[metric]!),
        ),
      )
    }
  }
})
