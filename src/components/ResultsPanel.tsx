import { useMemo } from 'react'
import { formatDistance } from '../lib/place.ts'
import { saveCsv, summarize, type Row } from '../lib/results.ts'
import { describe } from '../lib/settings.ts'

interface Props {
  rows: Row[]
  canDelete: boolean
  onDelete(): void
}

const pair = (a: number | null, b: number | null) => `${a?.toFixed(1) ?? '–'} / ${b?.toFixed(1) ?? '–'}`

export function ResultsPanel({ rows, canDelete, onDelete }: Props) {
  const summaries = useMemo(() => summarize(rows), [rows])
  return (
    <section>
      <h2>3. Results</h2>
      <div className="row">
        <button className="primary" disabled={!rows.length} onClick={() => void saveCsv(rows)}>Save CSV</button>
        <button className="danger" disabled={!rows.length || !canDelete} onClick={onDelete}>Delete all</button>
      </div>
      {summaries.length === 0 ? <p className="hint">No results yet.</p> : (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Time</th><th>Distance</th><th>Settings</th><th>Answered</th>
                <th>RSSI phone / base</th><th>SNR phone / base</th>
              </tr>
            </thead>
            <tbody>
              {summaries.map((s) => (
                <tr key={s.run}>
                  <td>{new Date(s.time).toLocaleTimeString()}</td>
                  <td>{formatDistance(s.distance)}</td>
                  <td>{describe(s.settings)}</td>
                  <td>{s.noLink ? 'no contact' : `${s.answered} of ${s.sent}`}</td>
                  <td>{pair(s.rssiPhone, s.rssiBase)}</td>
                  <td>{pair(s.snrPhone, s.snrBase)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
