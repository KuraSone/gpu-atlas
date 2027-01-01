import { useEffect, useLayoutEffect, useState, type ComponentType } from 'react'
import { calm } from '../lib/motion'
import { Button } from './ui/button'

type Translate = (text: string) => string
type Source<P> = { ready: () => ComponentType<P> | undefined; load: () => Promise<ComponentType<P>> }

/**
 * A page whose code loads when it is first opened. The page changes at once and says that it is loading. With
 * React.lazy the old page would stay, as if the click had been lost.
 */
export function onDemand<P extends { t: Translate }>({ ready, load }: Source<P>) {
  return function OnDemand(props: P) {
    const [View, setView] = useState(ready)
    const [failed, setFailed] = useState(false)
    useEffect(() => {
      if (View) return
      let here = true
      load().then(
        (view) => here && setView(() => view),
        () => here && setFailed(true),
      )
      return () => {
        here = false
      }
    }, [View])
    useLayoutEffect(() => {
      if (View) calm()
    }, [View])
    if (View) return <View {...props} />
    const { t } = props
    return (
      <div className="panel page-loading" role="status">
        <p>{t(failed ? '页面加载失败，请检查网络。' : '正在加载')}</p>
        {failed && (
          <Button className="primary" onClick={() => location.reload()}>
            {t('重新加载')}
          </Button>
        )}
      </div>
    )
  }
}
