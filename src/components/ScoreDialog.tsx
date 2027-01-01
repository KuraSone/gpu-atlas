import type { CardAction } from '../lib/dialog'
import CardActions from './CardActions'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog'

/** A card without specifications still has its score, and what can be done with it. */
export default function ScoreDialog({
  name,
  detail,
  score,
  actions,
  t,
  close,
}: {
  name: string
  detail: string
  score: string
  actions: CardAction[]
  t: (text: string) => string
  close: () => void
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="dialog p-0" closeLabel={t('关闭')}>
        <DialogHeader>
          <DialogTitle>{name}</DialogTitle>
          <DialogDescription>{detail}</DialogDescription>
        </DialogHeader>
        <div className="dialog-body">
          <p>{score}</p>
          <p>{t('暂未收录这款显卡的规格')}</p>
        </div>
        <CardActions actions={actions} t={t} close={close} />
      </DialogContent>
    </Dialog>
  )
}
