import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useControl } from 'react-map-gl/maplibre'

/** Group of buttons in the corner of the map. The map stacks it with its own, so they never overlap. */
export function MapButtons({ children }: { children: ReactNode }) {
  const [group] = useState(() => {
    const element = document.createElement('div')
    element.className = 'maplibregl-ctrl maplibregl-ctrl-group map-buttons'
    return element
  })
  useControl(() => ({ onAdd: () => group, onRemove: () => group.remove() }), { position: 'bottom-right' })
  return createPortal(children, group)
}
