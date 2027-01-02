type Timing = { duration: number; easing: string }
/** `speedAt` tells how fast it moves after so many seconds, so that the next motion can go on from there. */
type Spring = Timing & { speedAt: (seconds: number) => number }

// Safari before 17.2 throws on a curve made of points.
const drawsPoints = globalThis.CSS?.supports('transition-timing-function', 'linear(0, 1)') ?? true

/**
 * The motion of a spring, as in Apple's systems: fast at first, then a long soft end.
 * `response` is the time of one swing in seconds. With a `damping` of 1 it stops without passing its goal, below 1 it
 * goes a little too far and comes back. `velocity` is how fast it moves already, in whole ways per second.
 */
export function spring(response: number, damping = 1, velocity = 0): Spring {
  const speed = (2 * Math.PI) / response
  const decay = damping * speed
  const swing = speed * Math.sqrt(Math.max(0, 1 - damping ** 2))
  const left = (t: number) =>
    Math.exp(-decay * t) *
    (swing
      ? Math.cos(swing * t) + ((decay - velocity) / swing) * Math.sin(swing * t)
      : 1 + (decay - velocity) * t)
  const speedAt = (t: number) => (left(t) - left(t + 0.001)) * 1000
  // What is left of the way is too short to see.
  const seconds = Math.log(400) / decay + (damping === 1 ? 0.45 * response : 0)
  const duration = Math.round(seconds * 1000)
  if (!drawsPoints) return { speedAt, duration, easing: 'cubic-bezier(0.2, 0.9, 0.2, 1)' }
  const count = Math.ceil(seconds * 60)
  // A spring never quite arrives. Spread over the whole time, what is missing does not show as a leap at the end.
  const missing = left(seconds)
  const between = Array.from({ length: count - 1 }, (_, i) => (i + 1) / count)
  const points = [0, ...between.map((part) => +(1 - left(seconds * part) + missing * part).toFixed(5)), 1]
  return { speedAt, duration, easing: `linear(${points.join(', ')})` }
}
