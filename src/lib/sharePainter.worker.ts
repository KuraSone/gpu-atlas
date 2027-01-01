import inter from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'
import { paint, type Order } from './shareImage'
import type { Answer } from './sharePainter'

// The fonts of the page do not reach this thread.
const face = new FontFace('Inter Variable', `url(${inter})`, { weight: '100 900' })
const fonts = Reflect.get(globalThis, 'fonts') as FontFaceSet
fonts.add(face)
const ready = face.load().catch(() => {})

async function draw(order: Order) {
  await ready
  const canvas = new OffscreenCanvas(1, 1)
  // Drawn without the graphics card, which is busy with the dialog and would have to hand the picture back.
  await paint(canvas.getContext('2d', { willReadFrequently: true })!, order)
  return canvas.convertToBlob({ type: 'image/png' })
}
addEventListener('message', ({ data: { id, order } }: MessageEvent<{ id: number; order: Order }>) => {
  const answer = (blob?: Blob) => postMessage({ id, ...(blob && { blob }) } satisfies Answer)
  // Without a picture the page draws it itself.
  draw(order).then(answer, () => answer())
})
