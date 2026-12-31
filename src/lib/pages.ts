import { loadChinese, loadEnglish } from '../i18n'

// Explanations need their Chinese texts before the page draws.
const withTexts = <T>(page: Promise<T>) => Promise.all([page, loadChinese()]).then(([module]) => module)

let details: typeof import('../components/GpuDialog') | undefined
// React keeps a loading notice up for 0.3 s, even over a page that is already here. This one shows at once.
export const readyGpuDialog = () => details?.default
// Pages, details and the English texts outside the first view keep their own chunks. They load once the first view is idle,
// so opening one later does not wait for the network.
const loaders = {
  game: () => import('../components/GameLadder'),
  chips: () => withTexts(import('../components/ChipAtlas')),
  details: async () => (details = await withTexts(import('../components/GpuDialog'))),
  english: loadEnglish,
}
let warming = false
// A failed background load is not worth a reload. Opening the page asks for the chunk again.
export const isWarming = () => warming
export const openGameLadder = () => {
  warming = false
  return loaders.game()
}
export const openChipAtlas = () => {
  warming = false
  return loaders.chips()
}
// The dialog brings the sources and explanations of every card along.
export const openGpuDialog = () => {
  warming = false
  return loaders.details()
}

async function warm() {
  warming = true
  await Promise.allSettled([loaders.details(), loaders.game(), loaders.chips(), loaders.english()])
  warming = false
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
