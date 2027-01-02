type Figure = number | null | undefined
/** Sorts by a figure. What has none goes last in either order. */
export const byFigure =
  <T>(figureOf: (entry: T) => Figure, asc = false) =>
  (a: T, b: T) => {
    const [x, y] = [figureOf(a), figureOf(b)]
    if (x == null || y == null) return Number(x == null) - Number(y == null)
    return asc ? x - y : y - x
  }
