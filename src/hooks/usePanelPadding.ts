import { useEffect, useState } from 'react'

export interface MapPadding {
  left: number
  bottom: number
}

/** How much of the map the panel covers, so the map can centre on the visible part. */
export function usePanelPadding(panel: HTMLElement | null, wide: boolean) {
  const [padding, setPadding] = useState<MapPadding>({ left: 0, bottom: 0 })
  useEffect(() => {
    if (!panel) return
    const observer = new ResizeObserver(() => {
      const next = wide ? { left: panel.offsetLeft + panel.offsetWidth, bottom: 0 } : { left: 0, bottom: panel.offsetHeight }
      setPadding((old) => (old.left === next.left && old.bottom === next.bottom ? old : next))
    })
    observer.observe(panel)
    return () => observer.disconnect()
  }, [panel, wide])
  return padding
}
