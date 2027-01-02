import assert from 'node:assert/strict'
import { test } from 'vitest'
import { firstSharing, nextSharing, type View } from '../src/lib/sharing'

const view = (size: number): View => ({ data: { title: '', sections: [] }, start: 0, size })
const drawn = (url: string) => ({ url, file: new File([], url) })

test('a shared picture is being drawn, ready or failed, and late results do not count', () => {
  const [a, b] = [view(10), view(20)]
  const first = firstSharing(a)
  const ready = nextSharing(first, { type: 'drawn', of: a, drawn: drawn('a') })
  assert.equal(ready.picture.state, 'ready')
  const copied = nextSharing(ready, { type: 'noticed', of: a, notice: { kind: 'copied' } })
  assert.equal(copied.notice?.kind, 'copied')

  const next = nextSharing(copied, { type: 'change', view: b })
  assert.equal(next.notice, undefined)
  // The last picture stays in view.
  assert.deepEqual([next.picture.state, next.picture.last?.url], ['drawing', 'a'])
  for (const late of [
    { type: 'drawn', of: a, drawn: drawn('late') },
    { type: 'failed', of: a },
    { type: 'noticed', of: a, notice: { kind: 'copied' } },
    // Nothing to copy yet.
    { type: 'noticed', of: b, notice: { kind: 'copied' } },
  ] as const)
    assert.equal(nextSharing(next, late), next)

  const failed = nextSharing(next, { type: 'failed', of: b })
  assert.deepEqual([failed.picture.state, failed.picture.last?.url], ['failed', 'a'])
  assert.equal(nextSharing(failed, { type: 'change', view: a }).picture.state, 'drawing')
})
