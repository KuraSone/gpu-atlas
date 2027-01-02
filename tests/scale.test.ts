import assert from 'node:assert/strict'
import { test } from 'vitest'
import { scaleEnd } from '../src/lib/scale'

test('a few figures far above the others do not shorten every other bar', () => {
  assert.equal(scaleEnd([1250, 252, 220, 182, 156]).toFixed(1), (252 * 1.08).toFixed(1))
  assert.equal(scaleEnd([1250, 1200, 220, 182, 156, 150]).toFixed(1), (220 * 1.08).toFixed(1))
  // Without such a gap, or among very few cards, the first bar sets the scale.
  assert.equal(scaleEnd([252, 220, 182, 156]), 252)
  assert.equal(scaleEnd([1250, 252]), 1250)
  assert.equal(scaleEnd([]), 0)
})
