/** What a value rests on. The state machine for replacing one is in specWriter.ts. */
export type Status =
  | 'published'
  | 'reference'
  | 'measured'
  | 'derived'
  // FP32 and TF32 of a GeForce card run at the same clock, so one stands for both.
  | 'same_clock'
  | 'not_applicable'
  | 'unpublished'
