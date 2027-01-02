/** From this many times the next figure on, a figure would leave the other bars too short to compare. */
const apart = 2
const few = 3

/**
 * The figure at the end of the bars, for figures from high to low. A few that stand far above the others reach
 * beyond it. Their bars are as long as the list allows, and broken.
 */
export function scaleEnd(figures: number[]) {
  let end = figures[0] ?? 0
  for (let i = 0; i < few && i + few < figures.length; i++)
    if (figures[i]! >= apart * figures[i + 1]!) end = figures[i + 1]! * 1.08
  return end
}
