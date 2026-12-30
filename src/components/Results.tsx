import { useMemo } from 'react'
import { pointsByDistance, sharedAxes } from '../lib/chart.ts'
import { formatDistance } from '../lib/place.ts'
import { saveCsv, type Row, type Summary } from '../lib/results.ts'
import { describe } from '../lib/settings.ts'
import { qualityOf, testedSettings } from '../lib/stops.ts'
import { SettingChart } from './SettingChart.tsx'

interface Props {
  rows: Row[]
  summaries: Summary[]
  filter: string // name of one setting, empty for all
  onFilter(value: string): void
  onSelect(run: string): void
  canDelete: boolean
  onDelete(): void
}

/** Results of each setting: charts against distance, then a table of its tests. */
export function Results({ rows, summaries, filter, onFilter, onSelect, canDelete, onDelete }: Props) {
  const names = testedSettings(summaries)
  const groups = useMemo(() => testedSettings(summaries).map((name) => {
    const runs = summaries.filter((s) => describe(s.settings) === name)
    return { name, runs, points: pointsByDistance(runs) }
  }), [summaries])
  const axes = useMemo(() => sharedAxes(groups.flatMap((g) => g.points)), [groups])

  if (!rows.length) {
    return (
      <>
        <h1>Results</h1>
        <p className="hint">No results yet. Run a test, and its signal and answered pings appear here.</p>
      </>
    )
  }
  return (
    <>
      <h1>Results</h1>
      <div className="row">
        <button className="btn" onClick={() => void saveCsv(rows)}>Save CSV</button>
        <button className="btn danger" disabled={!canDelete} onClick={onDelete}>Delete all</button>
      </div>
      <label>
        Show
        <select value={filter} onChange={(e) => onFilter(e.target.value)}>
          <option value="">All settings</option>
          {names.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </label>
      <p className="hint">
        {filter ? 'Points on the map show the signal at my board.' : 'Points on the map show the answered pings. Choose one setting to see its signal there.'}
      </p>
      <p className="legend">
        <span><i className="key my" />My board</span>
        <span><i className="key remote" />Remote board</span>
      </p>
      {groups.filter((g) => !filter || g.name === filter).map(({ name, runs, points }) => (
        <section key={name} className="result">
          <h2>{name}</h2>
          {points.length ? <SettingChart name={name} points={points} axes={axes} />
            : <p className="hint">No chart, because the distance was not known.</p>}
          <RunsTable runs={runs} onSelect={onSelect} />
        </section>
      ))}
    </>
  )
}

const time = (iso: string) =>
  new Date(iso).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

function RunsTable({ runs, onSelect }: { runs: Summary[]; onSelect(run: string): void }) {
  return (
    <table>
      <thead>
        <tr><th>Distance</th><th>Answered</th><th>Mine</th><th>Remote</th><th>Time</th></tr>
      </thead>
      <tbody>
        {runs.map((run) => (
          <tr key={run.run}>
            <td>
              {run.position
                ? <button className="link" title="Show on the map" onClick={() => onSelect(run.run)}>{formatDistance(run.distance)}</button>
                : formatDistance(run.distance)}
            </td>
            <td><span className={`badge ${qualityOf([run])}`}>{run.noLink ? 'none' : `${run.answered} of ${run.sent}`}</span></td>
            <td>{run.rssiPhone?.toFixed(1) ?? '–'}</td>
            <td>{run.rssiBase?.toFixed(1) ?? '–'}</td>
            <td className="muted">{time(run.time)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
