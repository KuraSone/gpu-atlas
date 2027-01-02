import { cn } from '../lib/utils'
import { barStyle } from './gpuDisplay'

/** A bar of a ladder. It is broken when its figure lies beyond the end of the scale, where `ratio` is 1. */
export default function Bar({ tone, ratio }: { tone: string; ratio: number }) {
  return <i className={cn(tone, ratio > 1 && 'broken')} style={barStyle(Math.min(1, ratio))} />
}
