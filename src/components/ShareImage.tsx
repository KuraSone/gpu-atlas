import { useRef, useState } from 'react'
import { Share2 } from 'lucide-react'
import display from '../../data/catalog/display.json'
import type { ShareData } from '../lib/shareImage'
import { startImage, type Prepared } from '../lib/useSharing'
import SharePreview from './SharePreview'
import { Button } from './ui/button'

type Props = {
  t: (s: string) => string
  disabled: boolean
  build: () => ShareData
  /** Starts with every card in one picture, instead of the first ones of a long list. */
  whole?: boolean
  /** Offers to pick cards in the dialog, on a page where they cannot be ticked in the list. */
  choosable?: boolean
}

export default function ShareImage({ t, disabled, build, whole = false, choosable = false }: Props) {
  const [prepared, setPrepared] = useState<Prepared>()
  const early = useRef<Prepared>(undefined)
  // The image starts when the pointer reaches the button, so it is usually ready with the dialog.
  const prepare = () => (early.current ??= startImage(build(), whole ? Infinity : display.share.defaultSize))
  const forget = () => (early.current = undefined)
  return (
    <>
      <Button
        variant="outline"
        className="tool share"
        disabled={disabled}
        aria-label={t('分享图片')}
        onPointerEnter={prepare}
        onPointerDown={prepare}
        onPointerLeave={forget}
        onClick={() => {
          setPrepared(prepare())
          forget()
        }}
      >
        <Share2 />
        <span>{t('分享')}</span>
      </Button>
      {prepared && (
        <SharePreview prepared={prepared} t={t} choosable={choosable} close={() => setPrepared(undefined)} />
      )}
    </>
  )
}
