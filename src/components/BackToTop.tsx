import { ArrowUp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { scrollToTop } from '../lib/motion'

/** Appears once the first screen is out of view. */
export default function BackToTop({ t }: { t: (text: string) => string }) {
  const firstScreen = useRef<HTMLDivElement>(null)
  const [away, setAway] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => setAway(!entries.at(-1)?.isIntersecting))
    if (firstScreen.current) observer.observe(firstScreen.current)
    return () => observer.disconnect()
  }, [])
  return (
    <>
      <div ref={firstScreen} className="first-screen" />
      <button
        className={'to-top' + (away ? ' shown' : '')}
        aria-label={t('回到顶部')}
        title={t('回到顶部')}
        onClick={scrollToTop}
      >
        <ArrowUp />
      </button>
    </>
  )
}
