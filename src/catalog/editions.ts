/** How a card differs from what its maker sells. Cards without an edition are just that. */
export type Edition =
  // Workshops fit more memory or another board.
  | { kind: 'modded' }
  // Software lifts the limit of the tensor cores of the card `of`.
  | { kind: 'unlocked'; of: string }
  // It also turns on units that the maker had disabled.
  | { kind: 'unlockedCores'; of: string }

type Card = { edition?: Edition }
export const isModded = (g: Card) => g.edition?.kind === 'modded'
/** The card that was unlocked, for one that was. */
export const unlockedFrom = ({ edition }: Card) =>
  edition && edition.kind !== 'modded' ? edition.of : undefined
