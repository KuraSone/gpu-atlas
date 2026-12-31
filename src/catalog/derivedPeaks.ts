// Cards whose peak comes from another card. The details page explains it.
export const sharedFp32Ids = new Set<string>()
export const dSeriesTf32Ids = new Set<string>()

// The unlock doubles the rate of the tensor cores wherever they accumulate in FP32.
export const unlockedPeaks = { fp16_acc32: 'FP16', bf16_acc32: 'BF16', tf32: 'TF32', fp8_acc32: 'FP8' }
export const isUnlockedPeak = (g: { unlocked?: string | undefined }, k: string) =>
  !!g.unlocked && Object.hasOwn(unlockedPeaks, k)
