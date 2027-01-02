import type { CardAction } from '../lib/dialog'
import { Button } from './ui/button'

/** The foot of a card's dialog. Every action closes it, so that the list shows what has changed. */
export default function CardActions({
  actions,
  t,
  close,
}: {
  actions: CardAction[]
  t: (text: string) => string
  close: () => void
}) {
  if (!actions.length) return null
  return (
    <div className="card-actions">
      {actions.map(({ label, title, icon: Icon, disabled, run }) => (
        <Button
          key={label}
          variant="outline"
          className="tool"
          title={title && t(title)}
          disabled={disabled}
          onClick={() => {
            run()
            close()
          }}
        >
          <Icon />
          {t(label)}
        </Button>
      ))}
    </div>
  )
}
