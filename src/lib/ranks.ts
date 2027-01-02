/** Figures that look equal share a rank, and ranks keep their meaning when the order is reversed. */
export function ranksOf(figures: number[], shown: (figure: number) => string = String) {
  const ranks = new Map<string, string>()
  for (const [i, figure] of figures.toSorted((a, b) => b - a).entries())
    if (!ranks.has(shown(figure))) ranks.set(shown(figure), String(i + 1).padStart(2, '0'))
  return (figure: number) => ranks.get(shown(figure))!
}
