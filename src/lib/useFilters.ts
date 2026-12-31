import { useState } from 'react'

/** Whether the filters are toggled: folded beside a wide page, opened as a sheet on a phone. */
export function useFilters(compact: boolean) {
  const [state, set] = useState({ toggled: false, compact })
  // Crossing to the other layout returns them to their default.
  if (state.compact !== compact) set({ toggled: false, compact })
  return [state.toggled, (toggled: boolean) => set({ toggled, compact })] as const
}
