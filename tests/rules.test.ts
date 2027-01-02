import { expect, test } from 'vitest'
import { gpus } from '../src/catalog/assemble'
import { inspectField } from '../src/catalog/audit'
import { aboutField, fitsCard, ruleRows, type CardRule } from '../src/catalog/cardRules'
import { attributes, metrics, type Field } from '../src/catalog/fields'
import { keysOf } from '../src/lib/keys'
import { read } from '../scripts/data.mts'

test('every reason kept in the data is told about some card', () => {
  const fields: Field[] = ['codename', ...keysOf(metrics), ...keysOf(attributes)]
  const told = gpus.flatMap((g) => fields.map((k) => ({ g, k, reason: inspectField(g, k).reason })))
  const { exceptions, unsupported, references, capabilities } = read('catalog/audit')
  const { findings, checked } = read('catalog/officialGaps')
  const vendorRules = (['amd', 'intel', 'huawei', 'moorethreads', 'cambricon'] as const).flatMap((vendor) => {
    const rules = read(`catalog/${vendor}`)
    return [...rules.findings, ...rules.unsupported]
  })
  const lists = [exceptions, unsupported, references, findings, checked, vendorRules]
  const rules = ruleRows<CardRule>([...lists, ...Object.values(capabilities)].flat())
  const unused = rules.filter((rule) => {
    // The first blank is filled in from the card.
    const text = rule.reason.split(/[<|]/)[0]!
    return !told.some(
      ({ g, k, reason }) =>
        reason.includes(text) && aboutField(rule, k) && (!g.edition ? fitsCard(rule, g) : true),
    )
  })
  expect(unused).toEqual([])
})
