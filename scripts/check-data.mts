import { prepareCatalog } from './catalog.mts'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import type { Metric } from '../src/catalog/fields.ts'
import { Status } from '../src/catalog/status.ts'
import { Form } from '../src/catalog/forms.ts'
import type { RateClass } from '../src/catalog/architectures.ts'
import type { CardRule } from '../src/catalog/cardRules.ts'
import { at } from '../src/lib/at.ts'
import { read, readSchema, specFiles } from './data.mts'
import { readMessages } from './messages.mts'

const { metrics, attributes } = read('catalog/fields')
const { visibleKeys, defaultMetric, cardKeys, specColumns, ladders } = read('catalog/display')
const vendors = read('catalog/vendors')
const boardRules = read('catalog/boardRules')
const boardSpecs = read('sources/board-specs')
const peaks = read('sources/compute-peaks')
const links = read('sources/links')
const tensor = read('catalog/tensor')
const tensorOverrides = read('sources/tensor-overrides')
const computeCapabilities = read('catalog/computeCapabilities')
const { tests, powerBands, powerLimits } = read('gaming/benchmarks')

function source(url: string) {
  assert.equal(new URL(url).protocol, 'https:', url)
}
function linkId(id: string) {
  assert(Object.hasOwn(links, id), 'Unknown link ' + id)
  source(at(links, id))
}
function numbers(values: Record<string, number | undefined>) {
  for (const [field, value] of Object.entries(values)) {
    assert(Object.hasOwn(metrics, field), 'Unknown metric ' + field)
    assert(value != null && Number.isFinite(value) && value > 0, 'Invalid ' + field + ' ' + value)
  }
}
assert(visibleKeys.includes(defaultMetric))
assert.equal(new Set(visibleKeys).size, visibleKeys.length)
for (const field of [...visibleKeys, ...cardKeys, ...specColumns])
  assert(Object.hasOwn(metrics, field), field)
// Every architecture belongs to one vendor, and vendor metrics never overlap.
const architectures = read('catalog/architectures')
for (const [name, profile] of Object.entries(architectures)) {
  assert(Object.hasOwn(vendors, profile.vendor), name)
  for (const own of ['consumer', 'professional'] as const)
    if (profile.ratios) {
      numbers(profile.ratios[own])
      Object.values(profile.ratioSource?.[own] ?? {}).forEach((id) => linkId(id!))
    }
  for (const field of Object.keys(profile.defaults ?? {})) assert(['cc', 'tensor_gen'].includes(field), field)
  // A new NVIDIA architecture has to say what it does without. Other vendors list it in their own file.
  assert.equal(profile.lacks != null, profile.vendor === 'nvidia', name + ' lacks')
  assert.equal(profile.ratioSource != null, profile.ratios != null, name + ' ratioSource')
  if (profile.modifiedSparse) assert(profile.modifiedSource, name + ' modifiedSource')
  Object.values(profile.modifiedSource ?? {}).forEach((id) => linkId(id!))
}
for (const { staffPosts = [] } of Object.values(vendors)) staffPosts.forEach(linkId)
// Rows that are read from the top, see src/catalog/cardRules.ts.
const { capabilities } = read('catalog/audit')
const { checked, findings } = read('catalog/officialGaps')
const lacking = new Set<string>(Object.values(architectures).flatMap(({ lacks = [] }) => lacks))
assert.deepEqual([...lacking].toSorted(), Object.keys(capabilities).toSorted(), 'capabilities in audit.json')
const allFields = ['codename', ...Object.keys(metrics), ...Object.keys(attributes)]
const { groups } = read('catalog/modelRules')
const products = read('sources/products')
const known = {
  architectures: Object.keys(architectures),
  chips: Object.keys(read('sources/chips')),
  exceptChips: Object.keys(read('sources/chips')),
  forms: Object.keys(Form),
  exceptForms: Object.keys(Form),
  category: [...new Set(products.map((p) => p.category))],
  exceptCategory: [...new Set(products.map((p) => p.category))],
  vendor: Object.keys(vendors),
  group: Object.keys(groups),
}
// What the code calls these is what the schemas allow.
type Properties = { properties: { form: { enum: string[] } } }
const cardSchema = readSchema('gpu') as Properties
const { items: productSchema } = readSchema('products') as { items: Properties }
for (const { properties } of [cardSchema, productSchema])
  assert.deepEqual(properties.form.enum.toSorted(), Object.keys(Form).toSorted(), 'forms.ts')
// Each table allows some of the states. None may have one that the code does not know.
for (const file of readdirSync('data/schemas')) {
  const lists = readFileSync('data/schemas/' + file, 'utf8').matchAll(/"enum": (\[[^\]]*"derived"[^\]]*\])/g)
  for (const [, list] of lists)
    for (const state of JSON.parse(list!) as string[])
      assert(Object.hasOwn(Status, state), file + ' ' + state)
}
for (const arch of ladders.compute.architectures) assert(Object.hasOwn(architectures, arch), arch)
// Every table of rules names its conditions alike, so that fitsCard can read all of them.
const ownNames = [
  'arch',
  'chip',
  'chipCodes',
  'field',
  'form',
  'match',
  'prefix',
  'excludedForm',
  'exceptForm',
]
function checkRules(value: unknown, where: string) {
  if (!value || typeof value !== 'object') return
  for (const [key, child] of Object.entries(value)) checkRules(child, where + '.' + key)
  if (!where.match(/\.\d+$/) || Array.isArray(value)) return
  const row = value as CardRule & Record<string, unknown>
  for (const key of ownNames) assert(!Object.hasOwn(row, key), where + ' has its own name ' + key)
  for (const [key, options] of Object.entries(known))
    for (const name of [(row[key] ?? []) as string | string[]].flat())
      assert(options.includes(name), where + ' unknown ' + key + ' ' + name)
  for (const text of [row.name, row.url]) assert(text == null || new RegExp(text).source, where)
  for (const key of Object.keys(row.having ?? {})) assert(allFields.includes(key), where + ' ' + key)
  const { fields } = row
  if (typeof fields === 'string')
    assert(
      allFields.some((k) => new RegExp(fields).test(k)),
      where,
    )
  else for (const field of fields ?? []) assert(allFields.includes(field), where + ' ' + field)
}
for (const file of readdirSync('data/catalog'))
  if (!['filters.json', 'display.json'].includes(file))
    checkRules(JSON.parse(readFileSync('data/catalog/' + file, 'utf8')), file)
checkRules(read('sources/product-notes'), 'product-notes.json')
checkRules(read('sources/video-outputs').rules, 'video-outputs.json')
// The last row takes every card that is left.
for (const rows of [checked, findings]) assert.deepEqual(Object.keys(rows.at(-1)!), ['reason'])
for (const chip of Object.values(read('sources/chips')))
  assert(Object.hasOwn(architectures, chip.arch), chip.arch)
const exclusive = Object.values(vendors).flatMap((v) => v.fields)
assert.equal(new Set(exclusive).size, exclusive.length)
for (const { fields, detailKeys, aiKeys } of Object.values(vendors))
  for (const field of [...fields, ...detailKeys, ...aiKeys])
    assert(Object.hasOwn(metrics, field) || Object.hasOwn(attributes, field), field)
for (const [stage, rows] of Object.entries(boardRules)) {
  assert(['priority', 'fallback', 'final'].includes(stage), stage)
  for (const row of rows) {
    if (row.divisor != null) assert(row.divisor > 0 && row.formula)
  }
}
for (const [stage, map] of Object.entries(boardSpecs)) {
  assert(['priority', 'reference', 'fallback', 'final'].includes(stage), stage)
  for (const rows of Object.values(map)) {
    assert(Array.isArray(rows) && rows.length, 'Invalid board-specs rows')
    for (const row of rows) {
      assert(!row.having && !row.productIds, 'Per-product board spec must not have conditions')
      if (row.divisor != null) assert(row.divisor > 0 && row.formula)
    }
  }
}
const allBoardRows = [
  ...Object.values(boardRules).flat(),
  ...Object.values(boardSpecs).flatMap((map) => Object.values(map).flat()),
]
for (const row of allBoardRows) {
  linkId(row.source)
  assert(row.values || row.pcie || row.release, row.source)
  numbers(row.values ?? {})
}
for (const row of Object.values(peaks)) {
  linkId(row.source)
  row.inputs?.forEach(linkId)
  numbers(row.fields)
}
for (const rule of [...tensor.derivedTops, ...tensor.bridgeRules]) {
  if (rule.source) assert(Object.hasOwn(tensor.sources, rule.source), rule.source)
  for (const arch of rule.architectures ?? []) assert(Object.hasOwn(architectures, arch), arch)
  if (rule.input) assert(Object.hasOwn(metrics, rule.input), rule.input)
}
for (const rule of tensor.derivedTops) assert(rule.formula && rule.input && rule.architectures.length)
for (const rule of tensor.bridgeRules)
  assert.equal([rule.source, rule.input, rule.chipSource].filter(Boolean).length, 1)
for (const row of tensorOverrides.ratings) {
  if (row.source !== 'vendor_tensor') linkId(row.source)
  row.refs?.forEach(linkId)
  numbers({ [row.field]: row.value })
}
for (const row of tensorOverrides.headlines) row.sources.forEach(linkId)
for (const link of Object.values(tensorOverrides.noBridge)) linkId(link)
for (const row of Object.values(computeCapabilities)) {
  assert(row.cores > 0)
  Object.values(row.sources).forEach(linkId)
  for (const unit of ['tensor', 'rt', 'fp64', 'dp4a'] as const)
    assert.equal(!!row.sources[unit], !!row[unit], 'Source of ' + unit)
  assert.equal(!!row.sources.fp6, !!row.fp6OfFp4, 'Source of fp6')
}
const nvidia = read('catalog/nvidia')
for (const [sparse, dense] of Object.entries(nvidia.sparse)) assert(metrics[sparse] && metrics[dense], sparse)
for (const [name, { ratios, aiTops }] of Object.entries(architectures))
  for (const [own, top] of Object.entries(aiTops ?? {})) {
    linkId(top.source)
    const dense = at(nvidia.sparse as Record<string, string>, top.field) as Metric
    assert(ratios?.[own as RateClass][dense], name + ' has no ratio for its AI TOPS')
    // What professional cards count is also written where AI TOPS are filled in.
    const rows = own === 'professional' ? tensor.derivedTops : []
    for (const row of rows.filter(({ architectures }) => architectures.includes(name)))
      assert.equal(row.input, top.field, name + ' AI TOPS')
  }
assert(Object.hasOwn(tests, read('gaming/benchmarks').crossPlatform))
assert.equal(powerBands.length, powerLimits.length + 2)
assert(powerLimits.every((x, i) => x > 0 && (!i || x > at(powerLimits, i - 1))))
for (const groups of Object.values(read('gaming/memory'))) {
  const seen = new Set<string>()
  for (const group of groups) {
    assert(group.sources.length)
    group.sources.forEach(source)
    for (const [name, gb] of Object.entries(group.models)) {
      assert(!seen.has(name), 'Duplicate VRAM entry ' + name)
      seen.add(name)
      assert(
        [gb].flat().every((n) => Number.isFinite(n) && n > 0),
        name,
      )
    }
  }
}

// Every figure of computing power says what it counts. See src/catalog/formats.ts.
const formats = read('catalog/formats')
const computeFields = Object.keys(metrics).filter((k) => /^(fp|tf|bf|int)\d/.test(k))
assert.deepEqual(Object.keys(formats.metrics).toSorted(), computeFields.toSorted(), 'formats.json metrics')
for (const [k, { input, sparsity }] of Object.entries(formats.metrics)) {
  assert(/^(FP|TF|BF|INT)\d+$/.test(input) && ['dense', '2:4'].includes(sparsity), k)
  assert.equal(sparsity === '2:4', k.endsWith('_sparse'), k)
}
assert.deepEqual(Object.keys(formats.units).toSorted(), Object.keys(vendors).toSorted())
for (const arch of Object.keys(formats.architectureUnits)) assert(Object.hasOwn(architectures, arch), arch)
for (const rule of formats.accumulation) {
  const where = rule.vendor + ' ' + rule.fields.join(',')
  assert(Object.hasOwn(vendors, rule.vendor), where)
  for (const arch of rule.architectures ?? [])
    assert.equal(architectures[arch]?.vendor, rule.vendor, where + ' ' + arch)
  for (const k of rule.fields) {
    assert(Object.hasOwn(formats.metrics, k), where)
    // The name of a field promises FP32 accumulation, which a rule may leave open but never contradict.
    if (k.endsWith('_acc32')) assert([null, 'FP32'].includes(rule.accumulator), where)
  }
  assert([null, 'vector', 'matrix'].includes(rule.unit), where)
  assert(rule.accumulator === null || /^(FP|INT)\d+$/.test(rule.accumulator), where)
  assert(rule.sources?.length, where)
  rule.sources.forEach(source)
  assert.equal(rule.reason != null, rule.unit === null || rule.accumulator === null, where)
}

for (const [k, metric] of Object.entries(formats.metrics))
  // A low precision figure says in which formats weights and activations are.
  if (/^FP[468]$/.test(metric.input))
    assert.equal('operands' in metric && metric.operands, metric.input.replace(/^FP(\d)$/, 'W$1A$1'), k)
for (const [name, { text, sources }] of Object.entries(formats.encodingInfo)) {
  assert(/^\{formats\.encoding-[a-z0-9]+\}$/.test(text), name)
  assert(sources.length, name)
  sources.forEach(source)
  assert(
    formats.encodings.some((rule) => (rule.encodings as string[]).includes(name)),
    'Unused encoding ' + name,
  )
}
for (const rule of formats.encodings) {
  const where = rule.vendor + ' ' + rule.fields.join(',')
  assert(Object.hasOwn(vendors, rule.vendor), where)
  for (const arch of rule.architectures ?? [])
    assert.equal(architectures[arch]?.vendor, rule.vendor, where + ' ' + arch)
  for (const k of rule.fields) assert(Object.hasOwn(formats.metrics, k), where)
  assert(rule.sources.length, where)
  rule.sources.forEach(source)
  // An empty list says that the vendor leaves it open, and why.
  assert.equal(!rule.encodings.length, 'reason' in rule, where)
  for (const name of rule.encodings) assert(Object.hasOwn(formats.encodingInfo, name), where + ' ' + name)
}

const { patterns } = read('catalog/modelRules')
const { vendorAliases, productLines } = read('catalog/search')
for (const pattern of Object.values(patterns)) assert(new RegExp(pattern).source)
for (const vendor of Object.keys({ ...vendorAliases, ...productLines }))
  assert(Object.hasOwn(vendors, vendor), vendor)
const { anomalyTest } = read('gaming/benchmarks')
assert(Object.hasOwn(tests, anomalyTest))

// Enforce strict decoupling between silicon entities (chips.json / gpu-codenames.json) and product records.
const siliconOnly = new Set(['codename', 'cc', 'tensor_gen', 'process', 'die', 'transistors'])
for (const [id, spec] of specFiles().flatMap(([, entries]) => Object.entries(entries))) {
  for (const layer of ['base', 'overrides'] as const) {
    for (const key of Object.keys(spec[layer] ?? {}))
      assert(!siliconOnly.has(key), id + ' has silicon field ' + key)
  }
}
const codenames = read('sources/gpu-codenames')
for (const [code, { fullPackage }] of Object.entries(read('sources/chips')))
  for (const id of fullPackage?.cards ?? []) assert(codenames[id]?.codes.includes(code), code + ' ' + id)
// Explanations live in data/messages, in both languages. Data and code only refer to them.
const messages = readMessages()
const slots = (text: string) => [...new Set(text.match(/<\d>/g))].sort().join()
for (const [id, { zh, en, ...rest }] of Object.entries(messages)) {
  assert(zh && en && !Object.keys(rest).length, id + ' needs zh and en only')
  assert.equal(slots(zh), slots(en), id + ' uses different arguments in each language')
  assert(!/[{}|]/.test(zh + en), id)
  assert.doesNotMatch(en, /[\p{Script=Han}，。]/u, id)
}
const textFiles = (folder: string, pattern: RegExp) =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((file) => pattern.test(file))
    .map((file): [string, string] => [
      folder + '/' + file.replaceAll('\\', '/'),
      readFileSync(folder + '/' + file, 'utf8'),
    ])
const used = new Set<string>()
function useMessage(id: string, count: number, where: string) {
  assert(Object.hasOwn(messages, id), where + ' unknown message ' + id)
  const { zh } = at(messages, id)
  assert.equal(count, slots(zh) ? slots(zh).split(',').length : 0, where + ' arguments of ' + id)
  used.add(id)
}
for (const [file, text] of textFiles('data', /\.json$/)) {
  if (/^data\/(messages|schemas)\//.test(file)) continue
  assert.doesNotMatch(text, /"sourceCategor/, file + ' stores a category that follows from the address')
  // Inner references first, so that they count as one argument.
  let rest = text
  while (/\{[a-z]+\.[^{}"\s]/.test(rest))
    rest = rest.replace(/\{([a-z]+\.[^{}"|]+)((?:\|[^{}"|]*)*)\}/g, (_, id, args) => {
      useMessage(id, args.split('|').length - 1, file)
      return ''
    })
  // Labels of the page itself and titles of sources stay where they are.
  if (/^data\/(gaming|sources\/game-)|^data\/catalog\/(display|filters)\.json/.test(file)) continue
  assert.doesNotMatch(text, /。/, file + ' has a sentence that belongs in data/messages')
}
for (const [, text] of textFiles('src', /\.tsx?$/))
  for (const [, id] of text.matchAll(/'([a-z]+\.[A-Za-z0-9.-]+)'/g))
    if (id && Object.hasOwn(messages, id)) used.add(id)
for (const id of Object.keys(messages)) assert(used.has(id), 'Unused message ' + id)
// Searches read the names of architectures in the details before the dictionary has loaded.
const english = (file: string): Record<string, string> =>
  JSON.parse(readFileSync('src/i18n/' + file + '.en.json', 'utf8'))
const ui = english('ui')
const detailTerms = english('detailTerms')
for (const name of Object.keys(architectures))
  if (/\p{Script=Han}/u.test(name)) assert(detailTerms[name], name + ' needs a name in detailTerms.en.json')
for (const [zh, en] of Object.entries(detailTerms)) assert.equal(en, ui[zh] ?? en, zh)
// Facts belong in data: no architecture, web address or page of a document in the code.
const names = Object.keys(architectures).map((name) => name.replaceAll('.', '\\.'))
const fact = new RegExp(
  `(['"\`])(${names.join('|')})\\1|https?:\\\\?/\\\\?/\\w|#page=|\\w\\\\?\\.(com|cn|net|org|edu|jp|kr)\\b`,
)
for (const [file, text] of textFiles('src', /\.tsx?$/))
  text.split('\n').forEach((line, i) => assert.doesNotMatch(line, fact, `${file}:${i + 1} belongs in data`))
await prepareCatalog()
// Documents point to files that still exist.
for (const file of ['README.md', 'AGENTS.md', 'data/NOTES.md']) {
  const url = new URL('../' + file, import.meta.url)
  for (const [, link] of readFileSync(url, 'utf8').matchAll(/\]\((\.[^)#]*)/g))
    assert(link && existsSync(new URL(link, url)), file + ' links to a missing file: ' + link)
}
const { engines, devDependencies: tools } = JSON.parse(readFileSync('package.json', 'utf8')) as {
  engines: { node: string }
  devDependencies: Record<string, string>
}
// These two stay on their main version when the rest moves on.
assert(tools.typescript?.startsWith('^6.'), 'TypeScript stays at 6')
assert(tools['@types/node']?.startsWith('^24.') && engines.node.startsWith('^24.'), 'Node stays at 24')
const needed = `Node.js ${engines.node.replace('^', '')} `
assert(readFileSync('README.md', 'utf8').includes(needed), 'README.md must ask for ' + needed)
console.log('Catalog data checks passed.')
