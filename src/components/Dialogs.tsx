import type { Page } from '../catalog/sections'
import { lazy, useState, type ComponentProps } from 'react'
import { show, useShown, type CardAction } from '../lib/dialog'
import { openGpuDialog, readyGpuDialog } from '../lib/pages'
import DialogLoader from './DialogLoader'
import type { ListedGPU } from '../catalog/data'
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
export default function Dialogs({
  page,
  actionsOf,
  versionsOf,
  ...texts
}: ReturnType<typeof textsFor> & {
  page: Page
  actionsOf: (g: ListedGPU) => CardAction[]
  /** The cards that share a row with this one. */
  versionsOf: (g: ListedGPU) => ListedGPU[]
}) {
  const shown = useShown()
  if (!shown) return null
  const { target, actions, row } = shown
  if (target === 'info') return <NotesDialog page={page} t={texts.t} close={close} />
  return (
    <DialogLoader title={texts.nameOf(target)} t={texts.t} route={target.id} close={close}>
      <GpuDialog
        modal={target}
        versions={row?.cards ?? versionsOf(target)}
        scores={row?.scores ?? []}
        pick={(g) => show(g, actions, row)}
        actions={[...actions, ...actionsOf(target)]}
        {...texts}
        close={close}
      />
    </DialogLoader>
  )
}
