import assert from 'node:assert/strict'
import { test } from 'vitest'
import { startMoving, stopMoving, whenStill } from '../src/lib/stillness'

test('work waits until nothing moves, also when other work calls it off or moves something itself', () => {
  const [page, dialog] = [{}, {}]
  const done: string[] = []
  startMoving(page)
  whenStill(() => {
    done.push('first')
    forget()
  })
  const forget = whenStill(() => done.push('called off'))
  whenStill(() => {
    done.push('moves')
    startMoving(dialog)
  })
  whenStill(() => done.push('last'))
  assert.deepEqual(done, [])
  stopMoving(page)
  assert.deepEqual(done, ['first', 'moves'])
  stopMoving(dialog)
  assert.deepEqual(done, ['first', 'moves', 'last'])
})
