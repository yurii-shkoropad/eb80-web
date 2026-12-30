import { formatDistance } from '../lib/place.ts'
import { saveCsv, type Row, type Summary } from '../lib/results.ts'
import { RunDetails } from './RunDetails.tsx'
import { Section } from './Section.tsx'

interface Props {
  rows: Row[]
  summaries: Summary[] // already filtered
  settings: string[] // choices of the filter
  filter: string // empty for all
  onFilter(value: string): void
  onSelect(run: string): void
  canDelete: boolean
  onDelete(): void
}

const time = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })

export function ResultsSection({ rows, summaries, settings, filter, onFilter, onSelect, canDelete, onDelete }: Props) {
  return (
    <Section title="Results" summary={rows.length ? `${rows.length} pings saved on this device` : 'No results yet'}>
      {rows.length > 0 && (
        <>
          <div className="row">
            <button className="btn" onClick={() => void saveCsv(rows)}>Save CSV</button>
            <button className="btn danger" disabled={!canDelete} onClick={onDelete}>Delete all</button>
          </div>
          <label>
            Show on the map
            <select value={filter} onChange={(e) => onFilter(e.target.value)}>
              <option value="">All settings (answered pings)</option>
              {settings.map((name) => <option key={name} value={name}>{name} (signal)</option>)}
            </select>
          </label>
          <ul className="runs">
            {summaries.map((run) => (
              <li key={run.run}>
                <div className="run-place">
                  {run.position
                    ? <button className="link" onClick={() => onSelect(run.run)}>{formatDistance(run.distance)}</button>
                    : <span>{formatDistance(run.distance)}</span>}
                  <span className="muted">{time(run.time)}</span>
                </div>
                <RunDetails run={run} />
              </li>
            ))}
          </ul>
        </>
      )}
    </Section>
  )
}
