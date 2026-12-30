import { useEffect, useState } from 'react'

const NOTHING = { width: 0, height: 0 }

/** Current size of an element, 0 while it is not on the page. */
export function useSize(element: HTMLElement | null) {
  const [size, setSize] = useState(NOTHING)
  useEffect(() => {
    if (!element) return
    const observer = new ResizeObserver(() => setSize({ width: element.offsetWidth, height: element.offsetHeight }))
    observer.observe(element)
    return () => {
      observer.disconnect()
      setSize(NOTHING)
    }
  }, [element])
  return size
}
