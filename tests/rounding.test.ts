import assert from 'node:assert/strict'
import { test } from 'vitest'
import { gpus } from '../src/catalog/assemble'
import { defaultUnits, formatRounded, measureIn } from '../src/components/gpuDisplay'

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
