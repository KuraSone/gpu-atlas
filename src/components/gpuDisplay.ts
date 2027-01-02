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

// Units a reader can choose, for every page, dialog and image. The catalog records those with a factor of 1.
const scales = {
  flops: {
    GFLOPS: { factor: 1000, digits: 3 },
    TFLOPS: { factor: 1, digits: 3 },
    PFLOPS: { factor: 0.001, digits: 6 },
  },
  bandwidth: {
    'GB/s': { factor: 1, digits: 3 },
    'TB/s': { factor: 0.001, digits: 6 },
  },
}
export type Quantity = keyof typeof scales
export type Units = Record<Quantity, string>
export const quantities = Object.keys(scales) as Quantity[]
export const unitsOf = (quantity: Quantity) => Object.keys(scales[quantity])
export const defaultUnits: Units = { flops: 'TFLOPS', bandwidth: 'GB/s' }
export function quantityOf(k: string): Quantity | undefined {
  if (!Object.hasOwn(catalogMetrics, k)) return undefined
  return k === 'bandwidth_GBps' ? 'bandwidth' : unit(k) === 'TFLOPS' ? 'flops' : undefined
}
const tenths = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })
const twoDigits = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 2 })
export const formatPercent = (n: number) => (n < 1 ? twoDigits : tenths).format(n) + '%'

/** Formats values and names units in the chosen units, or as a share of the base card where it has a figure. */
export function measureIn(units: Units, base?: ListedGPU) {
  const isRelative = (k: string) => !!base?.values[k]
  const formats = Object.fromEntries(
    quantities.map((quantity) => {
      const { digits } = at<{ digits: number }>(scales[quantity], units[quantity])
      const scaled = new Intl.NumberFormat('en-US', { maximumFractionDigits: digits })
      return [quantity, (value: number) => scaled.format(value)]
    }),
  )
  /** A figure of the catalog as the number that is shown. */
  const amount = (k: string, value: number) => {
    if (isRelative(k)) return (value / base!.values[k]!) * 100
    const quantity = quantityOf(k)
    return quantity ? value * at<{ factor: number }>(scales[quantity], units[quantity]).factor : value
  }
  const unitOf = (k: string) => {
    if (isRelative(k)) return '%'
    const quantity = quantityOf(k)
    return quantity ? units[quantity] : unit(k)
  }
  return {
    units,
    base,
    isRelative,
    amount,
    unitOf,
    fmt(g: ListedGPU, k: string) {
      const value = g.values[k]
      if (value == null) return g.missing?.[k] ?? ''
      if (isRelative(k)) return formatPercent(amount(k, value))
      return (formats[quantityOf(k) ?? ''] ?? formatCount)(amount(k, value))
    },
    metricTitle: (t: Translate, k: string) => t(at(metrics, k)) + ' (' + unitOf(k) + ')',
  }
}
export const Measure = createContext(measureIn(defaultUnits))
export const useMeasure = () => use(Measure)
// Transistors are recorded in billions. Chinese counts them in units of 100 million.
export function localUnit(t: Translate, name: string) {
  const inChinese = name === unit('transistors') && t(name) === name
  return inChinese ? { label: '亿', factor: 10 } : { label: t(name), factor: 1 }
}
export const chipName = (g: ListedGPU) => g.codenames.join(' / ') || '—'
function texts(t: Translate, nameOf: (g: ListedGPU) => string) {
  return { t, nameOf, subtitle: (g: Pick<ListedGPU, 'detail'>) => t(g.detail).replace(/(\d) GB/g, '$1 GB') }
}
const chinese = texts(chineseText, (g) => g.name)
const english = texts(translate, (g) => modelName(g.name))
export const textsFor = (inEnglish: boolean) => (inEnglish ? english : chinese)
// A bar reads its length, from 0 to 1, in CSS.
export const barStyle = (ratio: number) => ({ '--ratio': ratio }) as CSSProperties
/** Room behind the longest bars for their values, in digits. Set on a list, so that its bars reach as far as they can. */
export function valueRoom(rows: { value: string; ratio: number }[]) {
  // A shorter bar leaves enough room by itself.
  const beside = rows.filter(({ ratio }) => ratio > 0.8)
  const digits = ({ value }: { value: string }) =>
    [...value].reduce((n, c) => n + (c === '%' ? 1.5 : /[.,]/.test(c) ? 0.5 : 1), 0)
  return { '--digits': Math.max(1, ...beside.map(digits)) } as CSSProperties
}
