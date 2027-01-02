import { keysOf } from '../lib/keys'
import type { Field } from './fields'
// Cards whose peak comes from another card. The details page explains it.
export const sharedFp32Ids = new Set<string>()
export const dSeriesTf32Ids = new Set<string>()

// The unlock doubles the rate of the tensor cores wherever they accumulate in FP32.
export const unlockedPeaks = { fp16_acc32: 'FP16', bf16_acc32: 'BF16', tf32: 'TF32', fp8_acc32: 'FP8' }
// More cores raise every peak of the chip.
export const unlockedCorePeaks = new Set<Field>([
  'fp32',
  'fp64',
  'int8',
  'int4',
  'ai_tops',
  ...keysOf(unlockedPeaks),
])
type Unlocked = { unlocked?: string | undefined; unlockedCores?: boolean | undefined }
export const isUnlockedPeak = (g: Unlocked, k: Field) =>
  !!g.unlocked && (g.unlockedCores ? unlockedCorePeaks.has(k) : Object.hasOwn(unlockedPeaks, k))
