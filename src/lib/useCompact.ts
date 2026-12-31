import { useEffect, useState } from 'react'

const narrow = matchMedia('(max-width: 760px)')

/** Whether the page uses its phone layout. The width matches the breakpoint in src/styles. */
export function useCompact() {
  const [compact, setCompact] = useState(narrow.matches)
  useEffect(() => {
    const sync = () => setCompact(narrow.matches)
    narrow.addEventListener('change', sync)
    return () => narrow.removeEventListener('change', sync)
  }, [])
  return compact
}
