import type { ShareData } from './shareImage'

/** What the picture shows. */
export type View = { data: ShareData; start: number; size: number }
type Drawn = { url: string; file: File }
/** The last picture stays in view until the next one is drawn, so the dialog does not flicker. */
type Picture = { state: 'drawing' | 'failed'; last?: Drawn } | { state: 'ready'; last: Drawn }
/** What became of the copy or the share of a picture that is ready. */
type Notice = { kind: 'copied' } | { kind: 'failed'; text: string }
export type Sharing = { view: View; picture: Picture; notice?: Notice }

type Event =
  | { type: 'change'; view: View }
  // Every result names its view, so one that comes late says nothing about the next picture.
  | ({ of: View } & (
      { type: 'drawn'; drawn: Drawn } | { type: 'failed' } | { type: 'noticed'; notice: Notice }
    ))

export const firstSharing = (view: View): Sharing => ({ view, picture: { state: 'drawing' } })

export function nextSharing(now: Sharing, event: Event): Sharing {
  const { view, picture } = now
  if (event.type === 'change') return { view: event.view, picture: { ...picture, state: 'drawing' } }
  if (event.of !== view) return now
  switch (event.type) {
    case 'drawn':
      return { view, picture: { state: 'ready', last: event.drawn } }
    case 'failed':
      return { view, picture: { ...picture, state: 'failed' } }
    case 'noticed':
      return picture.state === 'ready' ? { ...now, notice: event.notice } : now
  }
}
