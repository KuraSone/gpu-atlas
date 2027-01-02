import { isModded } from '../src/catalog/editions'
import assert from 'node:assert/strict'
import { test } from 'vitest'
import { gpus } from '../src/catalog/assemble'
import { inspectField } from '../src/catalog/audit'
import { encodingInfo, encodingOf, formatMetrics, formatOf } from '../src/catalog/formats'
import { metrics, attributes } from '../src/catalog/data'
import { resolveSource } from '../src/catalog/links'
import { classifySource, classifyUrl } from '../src/catalog/sourceCategories'
import { writeSpec } from '../src/catalog/specWriter'
import { isOfficial } from '../src/catalog/vendors'
import { videoOutputFor } from '../src/catalog/videoOutputs'
import type { Field } from '../src/catalog/fields'
import { entriesOf, keysOf } from '../src/lib/keys'
import { at } from '../src/lib/at'
import type { GPU } from '../src/catalog/assemble'
import { catalogRows } from '../scripts/catalogCsv.mts'
import { read } from '../scripts/data.mts'

const outputs = read('sources/video-outputs')
const mods = read('sources/modded-gpus')
const byId = new Map(gpus.map((g) => [g.id, g]))
const card = (id: string) => {
  const g = byId.get(id)
  assert(g, 'Missing card ' + id)
  return g
}

test('every figure of computing power says what it counts', () => {
  for (const g of gpus)
    for (const k of formatMetrics) {
      if (g.values[k] == null) continue
      const format = formatOf(g, k)
      assert(format, g.id + ' ' + k)
      // A blank is allowed only with the reason the vendor leaves it open.
      if (!format.unit || !format.accumulator) assert(format.reason, g.arch + ' ' + k)
    }
  // The dense TF32 peak of every NVIDIA card is a Tensor Core figure with FP32 accumulation.
  assert.deepEqual(formatOf(card('geforce-rtx-4090-desktop-24gb-gddr6x'), 'tf32'), {
    input: 'TF32',
    sparsity: 'dense',
    accumulator: 'FP32',
    unit: 'Tensor Core',
    sources: formatOf(card('geforce-rtx-4090-desktop-24gb-gddr6x'), 'tf32')!.sources,
    reason: undefined,
  })
})

test('every FP8 and FP4 figure names its operands and its encoding, or why not', () => {
  for (const g of gpus)
    for (const k of ['fp8_acc32', 'fp4_acc32'] as const) {
      if (g.values[k] == null) continue
      const { operands, encodings, reason, sources } = encodingOf(g, k)
      assert.equal(operands, k === 'fp8_acc32' ? 'W8A8' : 'W4A4', g.id)
      assert(encodings.length ? sources.length : reason, g.arch + ' ' + k)
      for (const name of encodings)
        assert(encodingInfo[name]?.text && encodingInfo[name].sources.length, name)
    }
  const of = (id: string, k: Field) => encodingOf(card(id), k).encodings
  assert.deepEqual(of('geforce-rtx-4090-desktop-24gb-gddr6x', 'fp8_acc32'), ['E4M3', 'E5M2'])
  assert.deepEqual(of('geforce-rtx-5090-desktop-32gb-gddr7', 'fp4_acc32'), ['NVFP4', 'MXFP4'])
  assert.deepEqual(of('instinct-mi300x-oam-192gb-hbm3', 'fp8_acc32'), ['E4M3FNUZ', 'E5M2FNUZ'])
})

test('every field has a source or a reason', () => {
  const ids = new Set<string>()
  for (const g of gpus) {
    assert(g.id && !ids.has(g.id), g.id)
    ids.add(g.id)
    assert(g.gameRenderingReason && g.gameRendering, g.id)
    if (g.gameRendering !== 'unknown') assert(g.gameRenderingSource?.startsWith('https://'), g.id)
    if (['L4', 'T4', 'A40', 'L40S', 'L40', 'L20', 'RTX PRO 6000 Server'].includes(g.name))
      assert.equal(g.gameRendering, 'conditional', g.id)
    if (['A100', 'A30'].includes(g.name)) assert.equal(g.gameRendering, 'unsupported', g.id)
    for (const key of keysOf({ ...metrics, ...attributes })) {
      const { kind, reason, value, urls } = inspectField(g, key)
      if (!isModded(g) && ['ai_tops', 'vendor_tensor', 'nvlink'].includes(key)) {
        if (value != null || g.state[key] === 'not_applicable') {
          assert(
            urls.length && urls.every((u) => g.sources.includes(u) && /^https?:\/\//.test(u)),
            g.id + ' ' + key,
          )
          assert.equal(value == null, g.state[key] === 'not_applicable', g.id + ' ' + key)
        }
        if (key === 'vendor_tensor' && value != null) assert.notEqual(g.state[key], 'derived', g.id)
      }
      if (value != null) {
        if (key in metrics) assert(Number.isFinite(value), g.id + ' ' + key)
        if (g.calculations?.[key])
          assert(
            urls.length &&
              ['derived', 'unlocked'].includes(kind) &&
              typeof reason === 'string' &&
              reason.trim() &&
              reason === g.calculations[key],
            g.id + ' ' + key,
          )
        continue
      }
      assert(reason.trim() && !/undefined|null/.test(reason), g.id + ' ' + key)
    }
  }
})

test('modified cards match their originals', () => {
  for (const { baseId, to } of mods) {
    const base = card(baseId)
    const modified = card(baseId + '-mod-' + to)
    assert(isModded(modified) && !base.edition)
    assert.equal(modified.values.memory_gb, to)
    assert.deepEqual(modified.codenames, base.codenames)
  }
})

test('video outputs follow the rules and exceptions', () => {
  for (const [id, expected] of Object.entries(outputs.overrides)) {
    assert.deepEqual(videoOutputFor(card(id)), { ...expected, source: resolveSource(expected.source) })
  }
  const sampleCard = { id: 'fixture', form: 'desktop', category: 'consumer' } as const
  assert.equal(videoOutputFor(sampleCard).output, 'unspecified')
  assert.equal(videoOutputFor({ ...sampleCard, edition: { kind: 'modded' } }).output, 'mod')
  assert.equal(
    videoOutputFor({ ...sampleCard, form: 'PCIe', edition: { kind: 'modded' }, category: 'datacenter' })
      .output,
    'none',
  )
})
const official = 'https://www.nvidia.com/example'
const thirdParty = 'https://example.org/board'
const forum = 'https://forums.developer.nvidia.com/example'

test('only documents of the vendors themselves are official', () => {
  assert(isOfficial(official))
  assert(!isOfficial(forum))
  assert(isOfficial('https://rocm.docs.amd.com/en/latest/reference/gpu-specs.html'))
  assert(!isOfficial('https://community.amd.com/t5/example'))
  assert(!isOfficial('https://example.org/www.amd.com/'))
  assert(isOfficial('https://download.intel.com/newsroom/example.pdf'))
  assert(!isOfficial('https://community.intel.com/t5/example'))
})

test('better sources replace weaker ones, never the other way round', () => {
  const sample: GPU = {
    ...at(gpus, 0),
    id: 'fixture',
    values: {},
    state: {},
    evidence: {},
    sourceCategories: {},
    calculations: undefined,
    attrs: undefined,
    codenames: ['test'],
  }
  const estimate = { value: 12, status: 'derived' as const, sources: [official, official], formula: '6 × 2' }
  const listing = { value: 14, status: 'published' as const, sources: [official] }
  const reading = { value: 13, status: 'measured' as const, sources: [forum] }
  assert(writeSpec(sample, 'fp32', { value: 10, status: 'reference', sources: [thirdParty] }))
  assert(!writeSpec(sample, 'fp32', estimate))
  assert(writeSpec(sample, 'fp32', estimate, 'official'))
  assert.deepEqual(sample.evidence.fp32, [official])
  assert.equal(sample.calculations?.fp32, estimate.formula)
  assert(writeSpec(sample, 'fp32', reading, 'measurement'))
  assert.equal(sample.calculations?.fp32, undefined)
  assert.deepEqual(sample.evidence.fp32, [forum])
  assert(writeSpec(sample, 'fp32', listing, 'official'))
  for (const policy of ['fill', 'replaceEstimate', 'official', 'recompute', 'measurement'] as const) {
    assert(!writeSpec(sample, 'fp32', reading, policy))
  }
  assert.equal(sample.values.fp32, listing.value)
  assert.equal(sample.state.fp32, 'published')
  assert.deepEqual(sample.evidence.fp32, [official])
  assert(writeSpec(sample, 'nvlink', { value: null, status: 'not_applicable', sources: [official] }))
  for (const policy of ['fill', 'replaceEstimate', 'official', 'measurement'] as const)
    assert(!writeSpec(sample, 'nvlink', estimate, policy))
  assert(!writeSpec({ ...sample, edition: { kind: 'modded' } }, 'boost_mhz', reading, 'measurement'))
  assert.throws(() => writeSpec(sample, 'codename', { ...listing, value: 'other' }, 'override'))
  assert.throws(() => writeSpec(sample, 'power_w', { ...listing, value: NaN }))
})

test('sources fall into their categories', () => {
  assert.equal(classifyUrl(official), 'official')
  assert.equal(classifyUrl('https://lenovopress.lenovo.com/lp1814'), 'official')
  assert.equal(classifyUrl('https://www.notebookcheck.net/example'), 'media')
  assert.equal(classifyUrl('https://www.bilibili.com/opus/1133185494242295830'), 'community')
  assert.equal(classifyUrl('https://en.wikipedia.org/wiki/GeForce_40_series'), 'estimated')
  assert.equal(classifySource({ status: 'published', sources: [official], value: 14 }), 'official')
  assert.equal(
    classifySource({
      status: 'reference',
      sources: ['https://www.tomshardware.com/reviews/test'],
      value: 14,
    }),
    'media',
  )
  assert.equal(classifySource({ status: 'measured', sources: [forum], value: 13 }), 'community')
  assert.equal(classifySource({ status: 'derived', sources: [official], value: 12 }), 'estimated')
  assert.equal(
    classifySource({
      status: 'reference',
      sources: ['https://en.wikipedia.org/wiki/GeForce_40_series'],
      value: 12,
    }),
    'estimated',
  )
  assert.equal(classifySource({ status: 'not_applicable', sources: [official], value: null }), undefined)
})

test('a value found only in an encyclopedia is never official', () => {
  for (const gpu of gpus)
    for (const [key, urls] of entriesOf(gpu.evidence))
      if (urls.length && urls.every((url) => url.startsWith('https://en.wikipedia.org/')))
        assert.notEqual(gpu.sourceCategories[key], 'official', gpu.id + ' ' + key)
})

test('announcements of the vendor in its own forum are official', () => {
  assert.equal(card('dgx-spark-superchip-128gb-lpddr5x').sourceCategories.msrp, 'official')
})

test('peaks at the same clock agree', () => {
  // Same-clock GeForce GPUs unify FP32 and TF32 values & official category; derived cards stay estimated.
  const rtx4080s = card('geforce-rtx-4080-super-desktop-16gb-gddr6x')
  assert.equal(rtx4080s.values.fp32, rtx4080s.values.tf32)
  assert.equal(rtx4080s.sourceCategories.fp32, 'official')
  assert.equal(rtx4080s.sourceCategories.tf32, 'official')
  const rtx5060ti = card('geforce-rtx-5060-ti-desktop-16gb-gddr7')
  assert.equal(rtx5060ti.values.fp32, rtx5060ti.values.tf32)
  assert.equal(rtx5060ti.sourceCategories.fp32, 'estimated')
  assert.equal(rtx5060ti.sourceCategories.tf32, 'estimated')
  // Laptop AI TOPS can assume a clock above the listed boost. Every other precision stays at that boost.
  for (const g of gpus.filter((g) => g.category === 'consumer' && g.form === 'laptop' && !isModded(g))) {
    const { tf32, fp16_acc32: fp16 } = g.values
    if (tf32 && fp16) assert(Math.abs(fp16 / tf32 - 2) < 0.03, g.id + ' FP16 and TF32 use different clocks')
  }
  // Cards where TF32 genuinely differs from FP32 remain distinct.
  assert.notEqual(card('a100-sxm-80gb-hbm2e').values.fp32, card('a100-sxm-80gb-hbm2e').values.tf32)
  assert.notEqual(
    card('rtx-5090-d-desktop-32gb-gddr7').values.fp32,
    card('rtx-5090-d-desktop-32gb-gddr7').values.tf32,
  )
  // BF16 and FP16 (FP32-acc) unify and propagate official category on RDNA 3/4, while CDNA 1 MI100 stays 2:1.
  const rx9070xt = card('radeon-rx-9070-xt-desktop-16gb-gddr6')
  assert.equal(rx9070xt.values.fp16_acc32, rx9070xt.values.bf16_acc32)
  assert.equal(rx9070xt.sourceCategories.fp16_acc32, 'official')
  assert.equal(rx9070xt.sourceCategories.bf16_acc32, 'official')
  const mi100 = card('instinct-mi100-pcie-32gb-hbm2')
  assert.equal(mi100.values.fp16_acc32, 184.6)
  assert.equal(mi100.values.bf16_acc32, 92.3)
})

test('sources and calculations match the listed fields', () => {
  for (const gpu of gpus) {
    assert.deepEqual(gpu.sources, [...new Set(Object.values(gpu.evidence).flat())], gpu.id)
    for (const key of keysOf(gpu.calculations ?? {}))
      assert.equal(gpu.state[key], 'derived', gpu.id + ' ' + key)
  }
})

test('every card exports a full row', async () => {
  // Cards without a published chip still export.
  const [head, ...rows] = await catalogRows((path) => import(path))
  assert(head)
  assert.equal(rows.length, gpus.length)
  for (const row of rows) assert.equal(row.length, head.length, String(row[0]))
})
