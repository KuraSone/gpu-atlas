import display from '../../data/catalog/display.json'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'

const notes = display.notes as [title: string, text: string][]

/** Apart from GpuDialog, which brings the sources of every card along. */
export default function NotesDialog({ t, close }: { t: (text: string) => string; close: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="dialog p-0" route="info" closeLabel={t('关闭')}>
        <DialogHeader>
          <DialogTitle>{t('数据说明')}</DialogTitle>
        </DialogHeader>
        <div className="dialog-body">
          {notes.map(([title, text]) => (
            <section className="note" key={title}>
              <h3>{t(title)}</h3>
              <p>{t(text)}</p>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
