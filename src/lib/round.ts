// Values keep every digit that was calculated. Only what a reader sees is rounded, here and in gpuDisplay.ts.
const upTo = (digits: number) => new Intl.NumberFormat('en-US', { maximumFractionDigits: digits })
const [whole, oneDigit, hundredths] = [upTo(0), upTo(1), upTo(2)] as const
const threeDigits = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 3 })
/** A figure of a list, rounded to what tells cards apart. */
export const formatRounded = (n: number) =>
  (n >= 1000 ? whole : n >= 10 ? oneDigit : n >= 1 ? hundredths : threeDigits).format(n)
