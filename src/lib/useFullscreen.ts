import { useEffect, useRef, useState } from 'react'
import { dialogOpen } from './dialog'
import { addLayer } from './navigation'

const leaveBrowser = () => {
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
}

/** The fullscreen view. Phones fill the page only, because their browsers handle real fullscreen poorly. */
export function useFullscreen(compact: boolean) {
  const [on, setOn] = useState(false)
  const wanted = useRef(on)
  useEffect(() => {
    wanted.current = on
    if (!on) leaveBrowser()
  }, [on])
  const toggle = () => {
    setOn(!on)
    if (on || compact) return
    // The browser takes its time. By then the reader may have left.
    document.documentElement.requestFullscreen?.().then(
      () => wanted.current || leaveBrowser(),
      () => {},
    )
  }
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setOn(false)
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])
  useEffect(() => {
    if (!on) return
    return addLayer({ close: () => setOn(false) })
  }, [on])
  useEffect(() => {
    if (!on) return
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !dialogOpen() && !e.defaultPrevented) setOn(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = before
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [on])
  return [on, toggle] as const
}
