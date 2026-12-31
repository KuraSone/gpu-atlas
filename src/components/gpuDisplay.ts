import type { CSSProperties } from 'react'
import { at } from '../lib/at'
import display from '../../data/catalog/display.json'
import { chineseText, modelName, translate } from '../i18n'
import { metrics as catalogMetrics, unit, type ListedGPU } from '../catalog/data'

// The catalog retains the full schema. Only the UI uses this list.
export const defaultMetric = display.defaultMetric
export const visibleKeys = display.visibleKeys
export const metrics = Object.fromEntries(visibleKeys.map((k) => [k, at(catalogMetrics, k)]))
type Translate = (text: string) => string
const numbers = new Intl.NumberFormat('en-US', { maximumFractionDigits: 3 })
export const formatCount = (n: number) => numbers.format(n)
export const fmt = (g: ListedGPU, k: string) => {
  const value = g.values[k]
  return value == null ? (g.missing?.[k] ?? '') : formatCount(value)
}
// Transistors are recorded in billions. Chinese counts them in units of 100 million.
export function localUnit(t: Translate, name: string) {
  const inChinese = name === '十亿' && t(name) === name
  return inChinese ? { label: '亿', factor: 10 } : { label: t(name), factor: 1 }
}
export const chipName = (g: ListedGPU) => g.codenames.join(' / ') || '—'
export const metricTitle = (t: Translate, k: string) => t(at(metrics, k)) + ' (' + unit(k) + ')'
function texts(t: Translate, nameOf: (g: ListedGPU) => string) {
  return { t, nameOf, subtitle: (g: ListedGPU) => t(g.detail).replace(/(\d) GB/g, '$1 GB') }
}
const chinese = texts(chineseText, (g) => g.name)
const english = texts(translate, (g) => modelName(g.name))
export const textsFor = (inEnglish: boolean) => (inEnglish ? english : chinese)
// A bar reads its length, from 0 to 1, in CSS.
export const barStyle = (ratio: number) => ({ '--ratio': ratio }) as CSSProperties
