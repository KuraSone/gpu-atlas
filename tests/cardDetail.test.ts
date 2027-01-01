import assert from 'node:assert/strict'
import { test } from 'vitest'
import { gpus } from '../src/catalog/assemble'

test('the details start with the memory, and tell cards of one name apart', () => {
  const seen = new Map<string, string>()
  for (const g of gpus) {
    const label = g.name + ' · ' + g.detail
    assert(g.detail.startsWith(g.mem) && g.mem, label)
    assert(!seen.has(label), label + ': ' + seen.get(label) + ', ' + g.id)
    seen.set(label, g.id)
  }
  const detailOf = (id: string) => gpus.find((g) => g.id === id)!.detail
  assert.equal(detailOf('a100-sxm-80gb-hbm2e'), '80 GB HBM2e · SXM')
  // Nothing more where the memory is enough.
  for (const g of gpus)
    if (!gpus.some((x) => x !== g && x.name === g.name && x.mem === g.mem)) assert.equal(g.detail, g.mem)
})
