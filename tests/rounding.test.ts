import assert from 'node:assert/strict'
import { test } from 'vitest'
import { gpus } from '../src/catalog/assemble'
import { keysOf } from '../src/lib/keys'
import { defaultUnits, formatPercent, measureIn } from '../src/components/gpuDisplay'
import { formatRounded } from '../src/lib/round'

test('a list rounds its figures half up, and the details keep them in full', () => {
  for (const [n, text] of [
    [1250, '1,250'],
    [251.9, '251.9'],
    [16.246, '16.2'],
    [12.25, '12.3'],
    [6.774, '6.77'],
    [0.5084, '0.508'],
    [0.016246, '0.0162'],
    [129, '129'],
  ] as const)
    assert.equal(formatRounded(n), text)
  const card = gpus.find((g) => g.name === 'RTX 3060 Ti')!
  const { fmt, fmtExact } = measureIn(defaultUnits)
  assert.equal(fmt(card, 'tf32'), '16.2')
  assert.equal(fmtExact(card, 'tf32'), '16.246')
})

test('a smaller figure never looks larger', () => {
  const figures = gpus.flatMap((g) => keysOf(g.values).flatMap((k) => g.values[k] ?? []))
  // Where the number of digits changes, both sides count.
  const edges = [0.01, 0.1, 1, 10, 100, 1000].flatMap((n) =>
    [0.9949, 0.9951, 0.9999, 1, 1.0001].map((x) => n * x),
  )
  for (const format of [formatRounded, formatPercent]) {
    const shown = [...figures, ...edges]
      .toSorted((a, b) => a - b)
      .map((n) => Number(format(n).replace(/[,%]/g, '')))
    assert(shown.every((n, i) => !i || n >= shown[i - 1]!))
  }
})
