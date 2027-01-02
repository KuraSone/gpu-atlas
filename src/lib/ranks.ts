/** Equal figures share a rank, and ranks keep their meaning when the order is reversed. */
export function ranksOf(figures: number[]) {
  const ranks = new Map<number, string>()
  for (const [i, figure] of figures.toSorted((a, b) => b - a).entries())
    if (!ranks.has(figure)) ranks.set(figure, String(i + 1).padStart(2, '0'))
  return (figure: number) => ranks.get(figure)!
}
