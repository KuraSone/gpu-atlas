import { paint, type Order } from './shareImage'

// A picture takes long to draw, and the first one also loads the fonts. Another thread does it, so that the dialog opens
// smoothly meanwhile. Where that is not possible, the page draws it itself.
type Job = { order: Order; done: (blob: Blob | Promise<Blob>) => void }
export type Answer = { id: number; blob?: Blob }

const jobs = new Map<number, Job>()
let last = 0
let worker: Worker | undefined
let broken = false

async function paintHere(order: Order) {
  await document.fonts.ready
  const canvas = document.createElement('canvas')
  await paint(canvas.getContext('2d')!, order)
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error('PNG'))), 'image/png'),
  )
}
function finish(id: number, blob?: Blob) {
  const job = jobs.get(id)
  jobs.delete(id)
  job?.done(blob ?? paintHere(job.order))
}
function start() {
  const painter = new Worker(new URL('./sharePainter.worker.ts', import.meta.url), { type: 'module' })
  painter.onmessage = ({ data }: MessageEvent<Answer>) => finish(data.id, data.blob)
  painter.onerror = () => {
    broken = true
    for (const id of [...jobs.keys()]) finish(id)
  }
  return painter
}

export function renderImage(order: Omit<Order, 'site'>): Promise<Blob> {
  // Keep the deployment directory, excluding filters, query parameters and fragments.
  const full = { ...order, site: new URL('./', location.href).href }
  if (broken || !('Worker' in globalThis)) return paintHere(full)
  worker ??= start()
  const id = ++last
  worker.postMessage({ id, order: full })
  return new Promise((done) => jobs.set(id, { order: full, done }))
}

/** Gets the other thread and its fonts ready, so that the first picture comes as fast as the next. */
export function warmPainter() {
  if (!('Worker' in globalThis)) return
  const row = { id: '', name: '显卡 GPU', detail: '显存 GB', cells: ['1'] }
  const data = { title: '显卡 GPU', sections: [{ labels: ['显卡', '算力'], rows: [row] }] }
  void renderImage({ data, start: 0, size: 1, dark: false })
}
