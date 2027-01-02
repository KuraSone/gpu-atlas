import { useRef } from 'react'
import { at } from '../lib/at'
import { useSlidingMark } from '../lib/motion'
import { useTheme, type Theme } from '../lib/theme'
import { GalleryHorizontal, Info, ListX, Moon, Sun, SunMoon } from 'lucide-react'
import display from '../../data/catalog/display.json'
import { comparing, sections, tabs, type Page } from '../catalog/sections'
import { maxPicked } from '../catalog/usePicked'
import { Badge } from './ui/badge'
import { Button } from './ui/button'

const { names } = display
const themes: Record<Theme, { label: string; Icon: typeof Sun }> = {
  system: { label: '主题：跟随系统', Icon: SunMoon },
  light: { label: '主题：浅色', Icon: Sun },
  dark: { label: '主题：深色', Icon: Moon },
}

export default function Header({
  t,
  english,
  page,
  go,
  goHome,
  pickedCount,
  clearPicked,
  showInfo,
  switchLanguage,
  slides,
  switchSlides,
}: {
  t: (text: string) => string
  english: boolean
  page: Page
  go: (page: Page) => void
  goHome: () => void
  pickedCount: number
  clearPicked: () => void
  showInfo: () => void
  switchLanguage: () => void
  slides: boolean
  switchSlides: () => void
}) {
  const { theme, nextTheme } = useTheme()
  const { label, Icon } = themes[theme]
  const nav = useRef<HTMLElement>(null)
  useSlidingMark(nav, '.on > span', '::after', page)
  return (
    <header>
      <div className="wrap flex items-center">
        <button className="brand flex items-center" onClick={goHome}>
          <svg className="brand-mark" viewBox="0 0 39 31" aria-hidden="true">
            <path fill="#12b988" d="M4.25 14H13L8.75 31H0Z" />
            <path fill="#089b74" d="M18.25 7H26L20 31H12.25Z" />
            <path fill="#087c61" d="M31.25 0H39L31.25 31H23.5Z" />
          </svg>
          <strong>
            GPU<span>Atlas</span>
          </strong>
        </button>
        <nav ref={nav}>
          {tabs.map((i) => (
            <button
              key={i}
              aria-current={page === i ? 'page' : undefined}
              className={page === i ? 'on' : ''}
              onClick={() => go(i)}
              // An iPhone may take the first tap for a hover and send no click. Opening a page twice does no harm.
              onPointerUp={(e) => e.pointerType === 'touch' && page !== i && go(i)}
            >
              <span>{t(at(names, i))}</span>
              {i === sections.compare && pickedCount > 0 && (
                <Badge
                  // A new count is a new element, so it plays its animation.
                  key={pickedCount}
                  variant="default"
                  className="h-5 min-w-5 px-1.5"
                  aria-label={
                    english
                      ? pickedCount + ' of ' + maxPicked + ' selected'
                      : '已选 ' + pickedCount + ' 款，最多 ' + maxPicked + ' 款'
                  }
                >
                  {pickedCount}
                </Badge>
              )}
            </button>
          ))}
        </nav>
        <div className="header-tools ml-auto flex items-center gap-1">
          {/* Keeps its place while there is nothing to clear, so the first card picked moves nothing. */}
          {comparing && (
            <Button
              variant="ghost"
              size="sm"
              className={'clear-picked' + (pickedCount ? '' : ' invisible')}
              aria-label={t('清空对比')}
              onClick={clearPicked}
            >
              <ListX />
              <span>{t('清空对比')}</span>
            </Button>
          )}
          <Button variant="ghost" size="sm" className="info" aria-label={t('数据说明')} onClick={showInfo}>
            <Info />
            <span>{t('数据说明')}</span>
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="language"
            lang={english ? 'zh-CN' : 'en'}
            aria-label={english ? '切换到中文' : 'Switch to English'}
            onClick={switchLanguage}
          >
            {english ? '中文' : 'EN'}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="slides"
            title={t(slides ? '滑动翻页：开' : '滑动翻页：关')}
            aria-label={t('滑动翻页')}
            aria-pressed={slides}
            onClick={switchSlides}
          >
            <GalleryHorizontal />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="theme"
            title={t(label)}
            aria-label={t(label)}
            onClick={nextTheme}
          >
            <Icon />
          </Button>
        </div>
      </div>
    </header>
  )
}
