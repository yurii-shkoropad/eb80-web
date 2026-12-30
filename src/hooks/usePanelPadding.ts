import { useEffect, useState, type RefObject } from 'react'

export interface MapPadding {
  left: number
  bottom: number
}

/** How much of the map the panel covers, so the map can centre on the visible part. */
export function usePanelPadding(panel: RefObject<HTMLElement | null>, wide: boolean) {
  const [padding, setPadding] = useState<MapPadding>({ left: 0, bottom: 0 })
  useEffect(() => {
    const element = panel.current!
    const observer = new ResizeObserver(() => {
      const next = wide ? { left: element.offsetWidth + 16, bottom: 0 } : { left: 0, bottom: element.offsetHeight }
      setPadding((old) => (old.left === next.left && old.bottom === next.bottom ? old : next))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [panel, wide])
  return padding
}
