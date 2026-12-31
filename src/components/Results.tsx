import { useMemo, useState } from 'react'
import { distanceAxis, pingAxis, pointsByDistance, pointsByPing, signalTicks } from '../lib/chart.ts'
import { formatDistance } from '../lib/place.ts'
import { formatTime, saveCsv, type Row, type Summary } from '../lib/results.ts'
import { describe } from '../lib/settings.ts'
import { qualityOf, testedSettings } from '../lib/stops.ts'
import { Compare } from './Compare.tsx'
import { SettingChart } from './SettingChart.tsx'
import { Switch } from './Switch.tsx'

interface Props {
  rows: Row[]
  summaries: Summary[]
  filter: string // name of one setting, empty for all
  onFilter(value: string): void
  onSelect(run: string): void
  canDelete: boolean
  onDelete(): void
}

type View = 'each' | 'compare'

/** Results of each setting (charts, then a table of its tests), or all settings on one chart. */
export function Results({ rows, summaries, filter, onFilter, onSelect, canDelete, onDelete }: Props) {
  const names = testedSettings(summaries)
  const [chosenView, setView] = useState<View>('compare')
  const view = names.length > 1 ? chosenView : 'each' // one setting has nothing to compare with
  const groups = useMemo(() => testedSettings(summaries).map((name) => {
    const runs = summaries.filter((s) => describe(s.settings) === name)
    return { name, runs, byDistance: pointsByDistance(runs), byPing: pointsByPing(rows.filter((r) => describe(r.settings) === name)) }
  }), [rows, summaries])
  const distance = useMemo(() => distanceAxis(groups.flatMap((g) => g.byDistance)), [groups])
  const signal = useMemo(() => signalTicks(groups.flatMap((g) => [...g.byDistance, ...g.byPing])), [groups])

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
      {names.length > 1 && (
        <Switch label="View" options={[['compare', 'Compare settings'], ['each', 'Each setting']]} value={view}
          onChange={(value) => { setView(value); onFilter('') }} />
      )}
      {view === 'compare' ? <Compare rows={rows} summaries={summaries} /> : (
        <>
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
          {groups.filter((g) => !filter || g.name === filter).map(({ name, runs, byDistance, byPing }) => (
            <section key={name} className="result">
              <h2>{name}</h2>
              {byDistance.length > 1 && (
                <>
                  <p className="hint">Average at each distance:</p>
                  <SettingChart name={`${name}, by distance`} points={byDistance} axis={distance} signal={signal} />
                </>
              )}
              <p className="hint">Every ping:</p>
              <SettingChart name={`${name}, every ping`} points={byPing} axis={pingAxis(byPing.length)} caption="Ping" signal={signal} />
              <RunsTable runs={runs} onSelect={onSelect} />
            </section>
          ))}
        </>
      )}
    </>
  )
}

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
            <td className="muted">{formatTime(run.time)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
