// Values keep every digit that was calculated. Only what a reader sees is rounded, here and in gpuDisplay.ts.
const upTo = (digits: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: digits })
const threeDigits = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 3 })
/** The larger a figure, the fewer digits behind its point tell cards apart. */
const steps = [
  { from: 1000, format: upTo(0) },
  { from: 10, format: upTo(1) },
  { from: 1, format: upTo(2) },
]
/** A figure of a list, rounded to what tells cards apart. */
export const formatRounded = (n: number) =>
  (steps.find(({ from }) => n >= from)?.format ?? threeDigits).format(n)
