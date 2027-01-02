import type { Status } from './status'
import supplements from '../../data/sources/compute-peaks.json'
import products from '../../data/sources/products.json'
import { at } from '../lib/at'
import { chips } from './chipSpecs'
import { chipMapping } from './codenames'
import type { Form } from './forms'
import { metrics, type ByField, type Category } from './fields'
import { entriesOf, keysOf } from '../lib/keys'
import { nvidiaRules, ratesOf } from './nvidia'
import { resolveSource, resolveSources } from './links'
import { inGroup } from './modelPatterns'
import { productSpecs } from './productSpecs'
import type { RenderingStatus } from './rendering'
import { classifySource, type SourceCategory } from './sourceCategories'
import type { VideoStatus } from './videoOutputs'
import { writeSpec } from './specWriter'

export type Supplement = {
  source: string
  fields: ByField<number>
  derived?: boolean
  inputs?: string[]
}
const consumerNames = new RegExp(nvidiaRules.consumer)

export const memoryTypes = new Map<string, string>()
function hydrate(p: (typeof products)[number]) {
  const { id, name, category, form } = p
  const values: ByField<number | null> = {}
  const spec = productSpecs(id)
  if (spec.memoryType) memoryTypes.set(id, spec.memoryType)
  const state: ByField<Status> = spec.state
  const chip = chipMapping(id)
  const arch = chip.arch ?? at(chips, chip.codes[0]).arch
  if (chip.codes.some((code) => at(chips, code).arch !== arch)) throw Error('候选核心架构不一致 ' + id)
  const codenames = [...chip.codes]
  const evidence: ByField<string[]> = codenames.length ? { codename: [...chip.sources] } : {}
  const sourceCategories: ByField<SourceCategory> = {}
  if (chip.status && codenames.length) state.codename = chip.status
  const codenameCat = classifySource({ ...chip, value: codenames[0] })
  if (codenameCat) sourceCategories.codename = codenameCat
  for (const k of keysOf(metrics)) {
    const row = spec.values[k]
    values[k] = row?.[0] ?? null
    if (row && row[0] != null) {
      state[k] = row[1]
      evidence[k] = resolveSources(row[2] ?? spec.sources)
      const cat = classifySource({ status: row[1], sources: evidence[k], value: row[0] })
      if (cat) sourceCategories[k] = cat
    }
  }
  const mem = values.memory_gb ? [values.memory_gb + ' GB', spec.memoryType].filter(Boolean).join(' ') : ''
  const sources: string[] = []
  return {
    name,
    arch,
    codenames,
    category: category as Category,
    form: form as Form,
    values,
    state,
    sourceCategories,
    mem,
    id,
    evidence,
    // Set by describeCards, once every card is known.
    detail: '',
    notes: p.notes,
    sources,
  }
}

export type GPU = ReturnType<typeof hydrate> & {
  modded?: boolean
  /** The original card, for one whose tensor cores were unlocked by software. */
  unlocked?: string
  /** The unlock also turned on units that the maker had disabled. */
  unlockedCores?: boolean
  /** Shared by cards that only differ in the size of their memory. */
  versionOf?: string
  explicitMemoryType?: boolean
  attrs?: ByField<string>
  calculations?: ByField<string>
  gameRendering?: RenderingStatus
  gameRenderingReason?: string
  gameRenderingSource?: string
  videoOutput?: VideoStatus
  videoOutputSource?: string
  // Why a listed metric is blank, as a short label.
  missing?: ByField<string>
}
function supplement(g: GPU) {
  const { name, values, evidence } = g
  function add(source: string, fields: ByField<number>, derived = false, inputs: string[] = []) {
    for (const [k, v] of entriesOf(fields)) {
      writeSpec(
        g,
        k,
        { value: v, status: derived ? 'derived' : 'published', sources: [source, ...inputs] },
        'replaceEstimate',
      )
    }
  }
  const entry = supplements[g.id]
  if (entry)
    add(
      resolveSource(entry.source),
      entry.fields,
      entry.derived,
      entry.inputs ? resolveSources(entry.inputs) : [],
    )
  // Use the GeForce throughput ratios only for unrestricted consumer SKUs.
  if (
    g.category === 'consumer' &&
    consumerNames.test(name) &&
    !inGroup(g, 'oem') &&
    !inGroup(g, 'restricted') &&
    values.fp32
  ) {
    const peak = values.fp32
    const { dense, source } = ratesOf(g)
    for (const [k, r] of entriesOf(dense)) {
      if (values[k] != null) continue
      add(source(k), { [k]: +(peak * r).toFixed(1) }, true, evidence.fp32)
    }
  }
  return g
}
/** Every product as its maker sells it. Modified cards build on these. */
export const standard: GPU[] = products.map(hydrate).map(supplement)
export const originals = new Map(standard.map((g) => [g.id, g]))
