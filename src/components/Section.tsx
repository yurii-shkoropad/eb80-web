import type { ReactNode } from 'react'

interface Props {
  title: string
  summary: string
  children: ReactNode
}

/** A part of the panel that opens and closes, with its current state under the title. */
export function Section({ title, summary, children }: Props) {
  return (
    <details className="section">
      <summary>
        <span>
          <span className="section-title">{title}</span>
          <span className="muted">{summary}</span>
        </span>
      </summary>
      <div className="section-body">{children}</div>
    </details>
  )
}
