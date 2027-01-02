import display from '../../data/catalog/display.json'
import { sections, type Page } from '../catalog/sections'
import { at } from '../lib/at'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog'

type Note = { title: string; text: string; pages: (keyof typeof sections)[] }
const notes = display.notes as Note[]

/** What a reader of this page may ask. Apart from GpuDialog, which brings the sources of every card along. */
export default function NotesDialog({
  page,
  t,
  close,
}: {
  page: Page
  t: (text: string) => string
  close: () => void
}) {
  const here = notes.filter(({ pages }) => pages.some((name) => sections[name] === page))
  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent className="dialog p-0" route="info" closeLabel={t('关闭')}>
        <DialogHeader>
          <DialogTitle>
            {t(at(display.names, page))} · {t('数据说明')}
          </DialogTitle>
        </DialogHeader>
        <div className="dialog-body">
          {here.map(({ title, text }) => (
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
