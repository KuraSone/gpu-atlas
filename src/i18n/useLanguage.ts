import { useDeferredValue, useLayoutEffect, useState } from 'react'
import { loadEnglish, preference, type Language } from '.'

// Rows switched together with the page. They fill the tallest screens.
const firstBatch = 30

function findFirstInView() {
  const rows = document.querySelectorAll('.ranking-row, .specs tbody tr:not(.rest)')
  let from = 0
  let to = rows.length
  while (from < to) {
    const middle = (from + to) >> 1
    if (rows[middle]!.getBoundingClientRect().bottom > 0) to = middle
    else from = middle + 1
  }
  return from
}

export function useLanguage(start: Language) {
  const [language, setLanguage] = useState(start)
  const english = language === 'en'
  // A long list takes a while to translate. The rows on screen switch at once, the others just after.
  const englishLater = useDeferredValue(english)
  const [firstInView, setFirstInView] = useState(0)
  useLayoutEffect(() => {
    document.documentElement.lang = language
  }, [language])
  async function switchLanguage() {
    const next = english ? 'zh-CN' : 'en'
    try {
      if (next === 'en') await loadEnglish()
    } catch {
      return
    }
    setFirstInView(findFirstInView())
    setLanguage(next)
    try {
      localStorage.setItem(preference, next)
    } catch {
      /* Storage may be disabled. */
    }
  }
  const englishRow = (index: number) =>
    index >= firstInView && index < firstInView + firstBatch ? english : englishLater
  return { english, englishRow, switchLanguage }
}
