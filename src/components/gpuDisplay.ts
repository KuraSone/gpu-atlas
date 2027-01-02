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
const upTo = (digits: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: digits })
const [whole, oneDigit, hundredths] = [upTo(0), upTo(1), upTo(2)] as const
const threeDigits = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 3 })
/** A figure of a list, rounded to what tells cards apart. */
export const formatRounded = (n: number) =>
  (n >= 1000 ? whole : n >= 10 ? oneDigit : n >= 1 ? hundredths : threeDigits).format(n)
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
  const fmt = (g: ListedGPU, k: string, format: (k: string) => (n: number) => string) => {
    const value = g.values[k]
    if (value == null) return g.missing?.[k] ?? ''
    return (isRelative(k) ? formatPercent : format(k))(amount(k, value))
  }
  return {
    units,
    base,
    isRelative,
    amount,
    unitOf,
    fmt: (g: ListedGPU, k: string) => fmt(g, k, () => formatRounded),
    /** In full, for the details of a card. */
    fmtExact: (g: ListedGPU, k: string) => fmt(g, k, (k) => formats[quantityOf(k) ?? ''] ?? formatCount),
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
const digitsIn = (value: string) =>
  [...value].reduce((n, c) => n + (c === '%' ? 1.5 : /[.,]/.test(c) ? 0.5 : 1), 0)
/** How long the longest bar of a list can be, when every bar has its value behind it. */
export function valueRoom(rows: { value: string; ratio: number }[]) {
  // The longest bar for each length of a value. A shorter one has more room behind it.
  const longest = new Map<number, number>()
  for (const { value, ratio } of rows) {
    const digits = digitsIn(value)
    longest.set(digits, Math.max(longest.get(digits) ?? 0.5, Math.min(1, ratio)))
  }
  const ends = [...longest].map(([digits, ratio]) => `(100% - 0.625rem - ${digits}ch) / ${ratio}`)
  return { '--end': `min(${ends.join() || '100%'})` } as CSSProperties
}
