import { useEffect, useState } from 'react'
import { dialogOpen } from './dialog'
import { addLayer } from './navigation'

/** The fullscreen view. Phones fill the page only, because their browsers handle real fullscreen poorly. */
export function useFullscreen(compact: boolean) {
  const [on, setOn] = useState(false)
  const toggle = () => {
    setOn(!on)
    if (on) {
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
    } else if (!compact) document.documentElement.requestFullscreen?.().catch(() => {})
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
    return addLayer({
      close: () => {
        setOn(false)
        if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
      },
    })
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
