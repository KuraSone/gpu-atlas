import { loadChinese, loadEnglish } from '../i18n'
import { warmPainter } from './sharePainter'

// Explanations need their Chinese texts before the page draws.
const withTexts = <T>(page: Promise<T>) => Promise.all([page, loadChinese()]).then(([module]) => module)

/** Loads a module once, and hands it out at once when it is already here. */
function chunk<M extends { default: unknown }>(load: () => Promise<M>) {
  let module: M | undefined
  return {
    ready: () => module?.default as M['default'] | undefined,
    load: async () => (module ??= await load()),
  }
}
const gameLadder = chunk(() => import('../components/GameLadder'))
const chipAtlas = chunk(() => withTexts(import('../components/ChipAtlas')))
const gpuDialog = chunk(() => withTexts(import('../components/GpuDialog')))

let warming = false
// A failed background load is not worth a reload. Opening the page asks for the chunk again.
export const isWarming = () => warming
const open = <M extends { default: unknown }>({ ready, load }: ReturnType<typeof chunk<M>>) => ({
  ready,
  load: async () => {
    warming = false
    return (await load()).default as M['default']
  },
})
export const gameLadderPage = open(gameLadder)
export const chipAtlasPage = open(chipAtlas)
// React keeps a loading notice up for 0.3 s, even over a dialog that is already here. This one shows at once.
export const readyGpuDialog = gpuDialog.ready
// The dialog brings the sources and explanations of every card along.
export const openGpuDialog = () => {
  warming = false
  return gpuDialog.load()
}

// Pages, details and the English texts outside the first view keep their own chunks. They load once the first view is
// idle, so opening one later does not wait for the network. The details are the largest, and must not hold up the pages.
async function warm() {
  warming = true
  await Promise.allSettled([gameLadder.load(), chipAtlas.load()])
  await Promise.allSettled([gpuDialog.load(), loadEnglish()])
  warming = false
  warmPainter()
}
export function warmPages() {
  // Safari has no requestIdleCallback.
  if (!('requestIdleCallback' in window)) {
    const timer = setTimeout(warm, 300)
    return () => clearTimeout(timer)
  }
  const id = requestIdleCallback(warm, { timeout: 2000 })
  return () => cancelIdleCallback(id)
}
