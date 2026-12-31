import { createContext, use, type CSSProperties } from 'react'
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

// The catalog records TFLOPS. Readers choose the unit that every page, dialog and image shows.
export const flopsUnits = {
  GFLOPS: { factor: 1000, digits: 3 },
  TFLOPS: { factor: 1, digits: 3 },
  PFLOPS: { factor: 0.001, digits: 6 },
}
export type FlopsUnit = keyof typeof flopsUnits
export const isFlopsUnit = (name: unknown): name is FlopsUnit =>
  typeof name === 'string' && Object.hasOwn(flopsUnits, name)
export const isFlops = (k: string) => Object.hasOwn(catalogMetrics, k) && unit(k) === 'TFLOPS'
function measureIn(flops: FlopsUnit) {
  const { factor, digits } = flopsUnits[flops]
  const scaled = new Intl.NumberFormat('en-US', { maximumFractionDigits: digits })
  const unitOf = (k: string) => (isFlops(k) ? flops : unit(k))
  return {
    unitOf,
    fmt(g: ListedGPU, k: string) {
      const value = g.values[k]
      if (value == null) return g.missing?.[k] ?? ''
      return isFlops(k) ? scaled.format(value * factor) : formatCount(value)
    },
    metricTitle: (t: Translate, k: string) => t(at(metrics, k)) + ' (' + unitOf(k) + ')',
  }
}
const measures = {
  GFLOPS: measureIn('GFLOPS'),
  TFLOPS: measureIn('TFLOPS'),
  PFLOPS: measureIn('PFLOPS'),
}
export const Flops = createContext<FlopsUnit>('TFLOPS')
/** Formats values and names units in the chosen unit. */
export const useMeasure = () => measures[use(Flops)]
// Transistors are recorded in billions. Chinese counts them in units of 100 million.
export function localUnit(t: Translate, name: string) {
  const inChinese = name === '十亿' && t(name) === name
  return inChinese ? { label: '亿', factor: 10 } : { label: t(name), factor: 1 }
}
export const chipName = (g: ListedGPU) => g.codenames.join(' / ') || '—'
function texts(t: Translate, nameOf: (g: ListedGPU) => string) {
  return { t, nameOf, subtitle: (g: ListedGPU) => t(g.detail).replace(/(\d) GB/g, '$1 GB') }
}
const chinese = texts(chineseText, (g) => g.name)
const english = texts(translate, (g) => modelName(g.name))
export const textsFor = (inEnglish: boolean) => (inEnglish ? english : chinese)
// A bar reads its length, from 0 to 1, in CSS.
export const barStyle = (ratio: number) => ({ '--ratio': ratio }) as CSSProperties
