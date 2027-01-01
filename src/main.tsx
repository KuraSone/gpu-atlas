import { createRoot } from 'react-dom/client'
import App from './App'
import { initialLanguage, loadEnglish } from './i18n'
import { showHints } from './lib/hints'
import { isWarming } from './lib/pages'
import './main.css'

// A deployment replaces the lazy-loaded chunks. Reload once when an open page asks for an old one.
window.addEventListener('vite:preloadError', () => {
  // Without a connection a reload would only lose the page.
  if (isWarming() || !navigator.onLine) return
  if (Date.now() - Number(sessionStorage.getItem('reloaded')) < 60_000) return
  sessionStorage.setItem('reloaded', String(Date.now()))
  location.reload()
})

showHints()

// The page always keeps the room for its bar. There is none where bars float. See base.css.
document.documentElement.classList.toggle('solid-bars', innerWidth > document.body.clientWidth)

// Wait for the dictionary instead of showing Chinese first. If it fails, start in Chinese.
const language = initialLanguage()
const ready =
  language === 'en'
    ? loadEnglish().then(
        () => language,
        () => 'zh-CN' as const,
      )
    : Promise.resolve(language)
void ready.then((language) =>
  createRoot(document.getElementById('root')!).render(<App language={language} />),
)
