import { useSyncExternalStore } from 'react'

// index.html reads the same key to set the colours before the first paint.
const preference = 'gpu-atlas.theme'
const system = matchMedia('(prefers-color-scheme: dark)')

export type Theme = 'system' | 'light' | 'dark'
function savedTheme(): Theme {
  try {
    const saved = localStorage.getItem(preference)
    return saved === 'light' || saved === 'dark' ? saved : 'system'
  } catch {
    return 'system'
  }
}

// The colours hang on the root alone. No component but the button knows them, so a new theme draws nothing again.
let theme = savedTheme()
let redraw = () => {}

function paint() {
  const root = document.documentElement
  const dark = theme === 'system' ? system.matches : theme === 'dark'
  if (root.classList.contains('dark') === dark) return
  // Swap the colours at once. Fading thousands of buttons together would freeze the page.
  root.classList.add('still')
  root.classList.toggle('dark', dark)
  requestAnimationFrame(() => {
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--background').trim())
    requestAnimationFrame(() => root.classList.remove('still'))
  })
  tintStatusBar()
}
/** Safari on iPhones colours the status bar like the element at the top, and keeps the colour while that element
    stays the same. Another one in its place for a moment makes it look again. */
function tintStatusBar() {
  const strip = document.createElement('div')
  strip.className = 'status-tint'
  document.body.append(strip)
  setTimeout(() => strip.remove(), 300)
}
system.addEventListener('change', paint)
paint()

function nextTheme() {
  // The first click always changes the colours, the third one follows the system again.
  const [other, same] = system.matches ? (['light', 'dark'] as const) : (['dark', 'light'] as const)
  const turn: Theme[] = ['system', other, same]
  theme = turn[(turn.indexOf(theme) + 1) % turn.length]!
  paint()
  redraw()
  try {
    if (theme === 'system') localStorage.removeItem(preference)
    else localStorage.setItem(preference, theme)
  } catch {
    /* Storage may be disabled. */
  }
}

/** Follows the system unless the reader picks a theme. */
export function useTheme() {
  const current = useSyncExternalStore(
    (changed) => {
      redraw = changed
      return () => (redraw = () => {})
    },
    () => theme,
  )
  return { theme: current, nextTheme }
}
