import supplements from '../../data/sources/compute-peaks.json'
import products from '../../data/sources/products.json'
import rates from '../../data/catalog/throughput.json'
import { at } from '../lib/at'
import { architecture } from './architectures'
import { chips } from './chipSpecs'
import { chipMapping } from './codenames'
import { metrics } from './fields'
import { resolveSource, resolveSources } from './links'
import { inGroup, modelPatterns } from './modelPatterns'
import { productSpecs } from './productSpecs'
import type { RenderingStatus } from './rendering'
import { classifySource, type SourceCategory } from './sourceCategories'
import { writeSpec } from './specWriter'

export type Supplement = {
  source: string
  sourceCategory?: SourceCategory
  fields: Record<string, number>
  derived?: boolean
  inputs?: string[]
}
const models = modelPatterns(rates.models)
const { adaPaper, paper: consumerPaper } = rates

export const memoryTypes = new Map<string, string>()
function hydrate(p: (typeof products)[number]) {
  const { id, name, category, form } = p
  const values: Record<string, number | null> = {}
  const spec = productSpecs(id)
  if (spec.memoryType) memoryTypes.set(id, spec.memoryType)
  const state: Record<string, string> = spec.state
  const chip = chipMapping(id)
  const arch = chip.arch ?? at(chips, chip.codes[0]).arch
  if (chip.codes.some((code) => at(chips, code).arch !== arch)) throw Error('候选核心架构不一致 ' + id)
  const codenames = [...chip.codes]
  const evidence: Record<string, string[]> = codenames.length ? { codename: [...chip.sources] } : {}
  const sourceCategories: Record<string, SourceCategory> = {}
  if (chip.status && codenames.length) state.codename = chip.status
  const codenameCat =
    chip.sourceCategory ??
    classifySource({ status: chip.status ?? 'published', urls: chip.sources, value: codenames[0] })
  if (codenameCat && codenames.length) sourceCategories.codename = codenameCat
  for (const k in metrics) {
    const row = spec.values[k]
    values[k] = row?.[0] ?? null
    if (row && row[0] != null) {
      state[k] = row[1]
      const urls = resolveSources(row[2] ?? spec.sources)
      evidence[k] = urls
      const cat = spec.sourceCategories?.[k] ?? classifySource({ status: row[1], urls, value: row[0] })
      if (cat) sourceCategories[k] = cat
    }
  }
  const mem = values.memory_gb ? [values.memory_gb + ' GB', spec.memoryType].filter(Boolean).join(' ') : ''
  const scope =
    form === 'multi'
      ? '整板合计'
      : form === 'superchip'
        ? '超级芯片'
        : form === 'console'
          ? '游戏主机'
          : form === 'handheld'
            ? 'PC 掌机'
            : form === 'apu'
              ? 'APU'
              : category === 'datacenter'
                ? form
                : ''
  const sources: string[] = []
  return {
    name,
    arch,
    codenames,
    category,
    form,
    values,
    state,
    sourceCategories,
    mem,
    id,
    evidence,
    detail: [arch, mem, scope].filter(Boolean).join(' · '),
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
  explicitMemoryType?: boolean
  attrs?: Record<string, string>
  calculations?: Record<string, string>
  gameRendering?: RenderingStatus
  gameRenderingReason?: string
  gameRenderingSource?: string
  videoOutput?: string
  videoDefault?: string
  videoOutputSource?: string
  // Why a listed metric is blank, as a short label.
  missing?: Record<string, string>
}
function supplement(g: GPU) {
  const { name, values, evidence, arch } = g
  function add(
    source: string,
    fields: Record<string, number>,
    derived = false,
    inputs: string[] = [],
    sourceCategory?: SourceCategory,
  ) {
    for (const [k, v] of Object.entries(fields)) {
      writeSpec(
        g,
        k,
        { value: v, status: derived ? 'derived' : 'published', sourceCategory, sources: [source, ...inputs] },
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
      entry.sourceCategory,
    )
  // Use the GeForce throughput ratios only for unrestricted consumer SKUs.
  if (
    g.category === 'consumer' &&
    models.consumer.test(name) &&
    !inGroup(g, 'oem') &&
    !inGroup(g, 'restricted') &&
    values.fp32
  ) {
    const peak = values.fp32
    const ratios = architecture(arch).ratios ?? {}
    for (const [k, r] of Object.entries(ratios)) {
      if (values[k] != null) continue
      const ref = arch === 'Turing' ? rates.turingPaper : k === 'int4' ? adaPaper + '#page=30' : consumerPaper
      add(ref, { [k]: +(peak * r).toFixed(1) }, true, evidence.fp32)
    }
  }
  return g
}
/** Every product as its maker sells it. Modified cards build on these. */
export const standard: GPU[] = products.map(hydrate).map(supplement)
export const originals = new Map(standard.map((g) => [g.id, g]))
