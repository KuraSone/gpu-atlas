import { barStyle } from './gpuDisplay'

/** A bar of a ladder, as long as `ratio` says, from 0 to 1. */
export default function Bar({ tone, ratio }: { tone: string; ratio: number }) {
  return <i className={tone} style={barStyle(ratio)} />
}
