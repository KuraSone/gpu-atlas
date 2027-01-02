/** How a card is built. check-data.mts keeps the schemas in step with this list. */
export const Form = {
  desktop: 'desktop',
  laptop: 'laptop',
  PCIe: 'PCIe',
  MXM: 'MXM',
  SXM: 'SXM',
  OAM: 'OAM',
  NPU: 'NPU',
  HGX: 'HGX',
  multi: 'multi',
  superchip: 'superchip',
  console: 'console',
  handheld: 'handheld',
  apu: 'apu',
} as const
export type Form = (typeof Form)[keyof typeof Form]
