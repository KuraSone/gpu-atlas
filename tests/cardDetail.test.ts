import assert from 'node:assert/strict'
import { test } from 'vitest'
import { gpus } from '../src/catalog/assemble'
import { emptyFilters } from '../src/catalog/filters'
import { filterCatalog } from '../src/catalog/filterCatalog'

const sizeOf = ({ mem }: { mem: string }) => mem.split(' ').slice(0, 2).join(' ')

test('the details start with the size of the memory, and tell cards of one name apart', () => {
  const seen = new Map<string, string>()
  for (const g of gpus) {
    const label = g.name + ' · ' + g.detail
    assert(g.detail.startsWith(sizeOf(g)) && g.mem, label)
    assert(!seen.has(label), label + ': ' + seen.get(label) + ', ' + g.id)
    seen.set(label, g.id)
  }
  const detailOf = (id: string) => gpus.find((g) => g.id === id)!.detail
  assert.equal(detailOf('a100-sxm-80gb-hbm2e'), '80 GB · SXM')
  // Nothing more where the size is enough, and the type only where nothing better tells two cards apart.
  for (const g of gpus) {
    const alike = gpus.filter((x) => x !== g && x.name === g.name && sizeOf(x) === sizeOf(g))
    if (!alike.length) assert.equal(g.detail, sizeOf(g))
    if (/DDR|HBM/.test(g.detail))
      assert(
        alike.some((x) => x.mem !== g.mem),
        g.id,
      )
  }
})

test('a search still finds the type of memory', () => {
  const filters = { ...emptyFilters, scope: [], vendor: [], version: [], query: 'GDDR7' }
  const { rows } = filterCatalog(filters, 'fp32', false)
  assert.equal(rows.length, gpus.filter((g) => g.mem.endsWith('GDDR7')).length)
})
