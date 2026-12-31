import { lazy, useState, type ComponentProps } from 'react'
import { show, useShown } from '../lib/dialog'
import { openGpuDialog, readyGpuDialog } from '../lib/pages'
import DialogLoader from './DialogLoader'
import type { textsFor } from './gpuDisplay'
import NotesDialog from './NotesDialog'

const LazyGpuDialog = lazy(openGpuDialog)
function GpuDialog(props: ComponentProps<typeof LazyGpuDialog>) {
  // Keeps its first choice, because another component would start the dialog afresh.
  const [View] = useState(() => readyGpuDialog() ?? LazyGpuDialog)
  return <View {...props} />
}

const close = () => show(null)

/** The data notes or the details of a card, over any page. */
export default function Dialogs(texts: ReturnType<typeof textsFor>) {
  const shown = useShown()
  if (!shown) return null
  if (shown === 'info') return <NotesDialog t={texts.t} close={close} />
  return (
    <DialogLoader title={texts.nameOf(shown)} t={texts.t} route={shown.id} close={close}>
      <GpuDialog modal={shown} {...texts} close={close} />
    </DialogLoader>
  )
}
