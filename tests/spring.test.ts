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

test('a spring does not leap over the last of its way', () => {
  for (const [response, damping, velocity] of [
    [0.43, 1, 0],
    [0.56, 1, 0],
    [0.43, 1, 12],
    [0.43, 1, -6],
    [0.4, 0.8, 0],
  ] as const) {
    const points = pointsOf(spring(response, damping, velocity))
    const steps = points.slice(1).map((point, i) => Math.abs(point - points[i]!))
    // On a wide window, this part of the way is two pixels.
    assert(steps.at(-1)! < 0.0015 && steps.at(-1)! <= steps.at(-2)! + 0.0002, String(steps.slice(-3)))
  }
})

test('a spring comes to rest at its goal, however fast it was sent away', () => {
  for (const velocity of [16, 0, -1, -100, -1e4, -1e6]) {
    const points = pointsOf(spring(0.42, 1, velocity))
    assert.deepEqual([points[0], points.at(-1)], [0, 1])
    // Away is away: it comes back from there, and never passes the goal.
    assert(Math.max(...points) <= 1, String(velocity))
    if (velocity >= 0)
      assert(
        points.every((point, i) => !i || point >= points[i - 1]!),
        String(velocity),
      )
    else assert(points[1]! < 0.1, String(velocity))
  }
})
