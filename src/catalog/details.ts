import type { GPU } from './assemble'
import type { ListedGPU } from './snapshot'

// Importing this module completes every listed card. In development the cards are complete from the start.
// The production build puts the packed details here.
export const detailed = (g: ListedGPU) => g as GPU
