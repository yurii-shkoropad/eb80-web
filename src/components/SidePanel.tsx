import type { ReactNode } from 'react'

interface Props {
  side: 'left' | 'right'
  name: string
  open: boolean
  onToggle(open: boolean): void
  children: ReactNode
}

/** Panel over the whole height. Closed, only its handle is left at the edge of the screen. */
export function SidePanel({ side, name, open, onToggle, children }: Props) {
  return (
    <aside className={`side-panel ${side}${open ? ' open' : ''}`} aria-label={name}
      onKeyDown={(e) => { if (e.key === 'Escape') onToggle(false) }}>
      <button className="handle" aria-expanded={open} title={`${open ? 'Hide' : 'Show'} ${name.toLowerCase()}`}
        onClick={() => onToggle(!open)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        <span>{name}</span>
      </button>
      <div className="side-panel-content" inert={!open}>{children}</div>
    </aside>
  )
}
