import assert from 'node:assert/strict'
import { test } from 'vitest'
import { ranksOf } from '../src/lib/ranks'

test('equal figures share a rank, whatever the order of the list', () => {
  for (const list of [
    [90, 80, 80, 70],
    [70, 80, 80, 90],
  ]) {
    const rankOf = ranksOf(list)
    assert.deepEqual([90, 80, 70].map(rankOf), ['01', '02', '04'])
  }
})

test('figures that look the same share a rank', () => {
  const rankOf = ranksOf([82.6, 82.575, 82.4], (n) => n.toFixed(1))
  assert.deepEqual([82.6, 82.575, 82.4].map(rankOf), ['01', '01', '03'])
})
