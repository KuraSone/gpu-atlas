/** What a value rests on. specWriter.ts decides which one may replace which. */
export const Status = {
  published: 'published',
  reference: 'reference',
  measured: 'measured',
  derived: 'derived',
  // FP32 and TF32 of a GeForce card run at the same clock, so one stands for both.
  same_clock: 'same_clock',
  not_applicable: 'not_applicable',
  unpublished: 'unpublished',
} as const
export type Status = (typeof Status)[keyof typeof Status]
