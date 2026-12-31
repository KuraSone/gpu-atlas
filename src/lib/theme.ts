import { useLayoutEffect, useState, useSyncExternalStore } from 'react'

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

/** Follows the system unless the reader picks a theme. */
export function useTheme() {
  const [theme, setTheme] = useState(savedTheme)
  const systemDark = useSyncExternalStore(
    (changed) => {
      system.addEventListener('change', changed)
      return () => system.removeEventListener('change', changed)
    },
    () => system.matches,
  )
  const dark = theme === 'system' ? systemDark : theme === 'dark'
  useLayoutEffect(() => {
    // Swap the colours at once. Fading thousands of buttons together would freeze the page.
    const root = document.documentElement
    root.classList.add('still')
    root.classList.toggle('dark', dark)
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', getComputedStyle(root).getPropertyValue('--background').trim())
    const frame = requestAnimationFrame(() => root.classList.remove('still'))
    return () => cancelAnimationFrame(frame)
  }, [dark])
  function nextTheme() {
    // The first click always changes the colours, the third one follows the system again.
    const [other, same] = systemDark ? (['light', 'dark'] as const) : (['dark', 'light'] as const)
    const next = theme === 'system' ? other : theme === other ? same : 'system'
    setTheme(next)
    try {
      if (next === 'system') localStorage.removeItem(preference)
      else localStorage.setItem(preference, next)
    } catch {
      /* Storage may be disabled. */
    }
  }
  return { theme, dark, nextTheme }
}
