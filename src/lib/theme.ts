import { useCallback, useEffect, useLayoutEffect, useState } from 'react'

// index.html reads the same key to set the colours before the first paint.
const preference = 'gpu-atlas.theme'
const system = matchMedia('(prefers-color-scheme: dark)')

function hasChoice() {
  try {
    return localStorage.getItem(preference) !== null
  } catch {
    return false
  }
}

/** Follows the system until the reader picks the other theme. Picking the system's theme follows it again. */
export function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  useEffect(() => {
    const follow = () => {
      if (!hasChoice()) setDark(system.matches)
    }
    system.addEventListener('change', follow)
    return () => system.removeEventListener('change', follow)
  }, [])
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
  const choose = useCallback((next: boolean) => {
    setDark(next)
    try {
      if (next === system.matches) localStorage.removeItem(preference)
      else localStorage.setItem(preference, next ? 'dark' : 'light')
    } catch {
      /* Storage may be disabled. */
    }
  }, [])
  return [dark, choose] as const
}
