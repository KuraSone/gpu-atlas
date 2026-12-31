import { Component, Suspense, type ReactNode } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'

type Props = {
  title: string
  route: string
  t: (text: string) => string
  close: () => void
  children: ReactNode
}

function Shell({ title, route, t, close, children }: Props) {
  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="dialog p-0 loading" route={route} closeLabel={t('关闭')}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="dialog-body">{children}</div>
      </DialogContent>
    </Dialog>
  )
}

// The dialog and its sources load on demand. A failed download must not take the page down.
export default class DialogLoader extends Component<Props, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  override render() {
    const { title, route, t, close, children } = this.props
    const shell = (text: string) => (
      <Shell title={title} route={route} t={t} close={close}>
        <p role="status">{t(text)}</p>
      </Shell>
    )
    if (this.state.failed) return shell('资料加载失败，请检查网络后刷新页面。')
    return <Suspense fallback={shell('正在加载资料')}>{children}</Suspense>
  }
}
