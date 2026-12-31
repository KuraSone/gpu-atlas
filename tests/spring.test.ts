import assert from 'node:assert/strict'
import { test } from 'vitest'
import { spring } from '../src/lib/spring'

const pointsOf = ({ easing }: { easing: string }) =>
  easing.slice('linear('.length, -1).split(', ').map(Number)

test('a spring starts fast, ends softly and arrives', () => {
  const points = pointsOf(spring(0.4))
  assert.equal(points[0], 0)
  assert.equal(points.at(-1), 1)
  assert(points.every((point, i) => i === 0 || point >= points[i - 1]!))
  assert(points[Math.round(points.length / 2)]! > 0.85)
  assert(points.at(-2)! > 0.99)
})

test('only a loose spring passes its goal, and only a little', () => {
  assert(Math.max(...pointsOf(spring(0.4, 1))) <= 1)
  const highest = Math.max(...pointsOf(spring(0.4, 0.8)))
  assert(highest > 1.005 && highest < 1.03, String(highest))
})

test('a spring goes on as fast as the finger let it go', () => {
  assert(pointsOf(spring(0.4, 1, 10))[2]! > pointsOf(spring(0.4))[2]!)
})
