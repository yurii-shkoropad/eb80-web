import { useMemo, useState } from 'react'
import { delayTicks, distanceAxis, pingAxis, rssiTicks, snrTicks, type ChartPoint } from '../lib/chart.ts'
import { compareSettings, type Compared } from '../lib/compare.ts'
import { formatDistance } from '../lib/place.ts'
import { formatTime, type Row, type Summary } from '../lib/results.ts'
import { Chart, type Panel } from './Chart.tsx'
import { Switch } from './Switch.tsx'

type Along = 'ping' | 'distance'
type Board = 'My' | 'Remote'

const COLOURS = 8 // in style.css
const NEAR_METRES = 20 // tests are never made at exactly the same distance

/** After all colours are used once, they repeat with a dashed line. */
const lineStyle = (slot: number) => `setting-${(slot % COLOURS) + 1}${slot % (2 * COLOURS) >= COLOURS ? ' dashed' : ''}`

/** One line per setting on the same chart. The table is also the legend. */
export function Compare({ rows, summaries }: { rows: Row[]; summaries: Summary[] }) {
  const { common, compared } = useMemo(() => compareSettings(rows, summaries), [rows, summaries])
  const [hidden, setHidden] = useState<string[]>([])
  const [chosenAlong, setAlong] = useState<Along>('ping')
  const [board, setBoard] = useState<Board>('My')
  const [active, setActive] = useState<number | null>(null)

  const hasDistances = compared.some((c) => c.byDistance.length > 1)
  const along = hasDistances ? chosenAlong : 'ping'
  const pointsOf = (c: Compared) => (along === 'ping' ? c.pings : c.byDistance)
  const visible = compared.filter((c) => !hidden.includes(c.name))
  const points = visible.flatMap(pointsOf)

  // Along the distance there is always a chosen place, because an average of all distances says nothing
  const at = active ?? (along === 'distance' && points.length ? Math.max(...points.map((p) => p.at)) : null)

  const lines = (value: (p: ChartPoint) => number | null | undefined) =>
    visible.map((c) => ({ className: lineStyle(c.slot), dots: pointsOf(c).map((p) => ({ at: p.at, value: value(p) })) }))
  const panels: Panel[] = [
    { title: 'RSSI, dBm', height: 110, ticks: rssiTicks(points), lines: lines((p) => p[`rssi${board}`]) },
    { title: 'SNR, dB', height: 80, ticks: snrTicks(points), lines: lines((p) => p[`snr${board}`]) },
    along === 'ping'
      ? { title: 'Delay, ms', height: 70, ticks: delayTicks(points), lines: lines((p) => p.delay) }
      : { title: 'Answered', height: 60, ticks: [0, 50, 100], format: (v) => `${v}%`, lines: lines((p) => (p.answered / p.sent) * 100) },
  ]
  const longest = Math.max(1, ...visible.map((c) => c.pings.length))

  return (
    <>
      {hasDistances && (
        <Switch label="Compare by" options={[['ping', 'Every ping'], ['distance', 'Distance']]} value={along}
          onChange={(value) => { setAlong(value); setActive(null) }} />
      )}
      <Switch<Board> label="Received by" options={[['My', 'My board'], ['Remote', 'Remote board']]} value={board} onChange={setBoard} />
      <p className="hint">
        {along === 'ping' ? 'Latest test of each setting.' : 'Average of all tests at each distance.'}
        {common && ` All with ${common}.`}
      </p>
      <div className="compare">
        <table>
          <thead>
            <tr>
              <th>
                <label>
                  <input type="checkbox" checked={visible.length === compared.length} aria-label="Show all settings"
                    onChange={() => setHidden(visible.length === compared.length ? compared.map((c) => c.name) : [])} />
                  {at === null ? 'Whole test' : along === 'ping' ? `Ping ${at}` : `At ${formatDistance(at)}`}
                </label>
              </th>
              <th>Answered</th><th>RSSI</th><th>SNR</th>{along === 'ping' && <th>Delay</th>}
            </tr>
          </thead>
          <tbody>
            {compared.map((c) => {
              const shown = !hidden.includes(c.name)
              const values = shown ? valuesAt(c, along, at) : null
              return (
                <tr key={c.name}>
                  <td>
                    <label>
                      <input type="checkbox" checked={shown} aria-label={c.name}
                        onChange={() => setHidden(shown ? [...hidden, c.name] : hidden.filter((name) => name !== c.name))} />
                      <i className={`line-key ${lineStyle(c.slot)}`} />
                      <span>
                        {c.label}
                        {along === 'ping' && <small>{c.latest.distance === null ? formatTime(c.latest.time) : formatDistance(c.latest.distance)}</small>}
                      </span>
                    </label>
                  </td>
                  <td>{values ? answeredText(values, along === 'ping' && at !== null) : '–'}</td>
                  <td>{values?.[`rssi${board}`]?.toFixed(1) ?? '–'}</td>
                  <td>{values?.[`snr${board}`]?.toFixed(1) ?? '–'}</td>
                  {along === 'ping' && <td>{values?.delay == null ? '–' : Math.round(values.delay)}</td>}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {points.length > 0 ? (
        <Chart label="Chart that compares settings. The table above has the values." panels={panels}
          axis={along === 'ping' ? pingAxis(longest) : distanceAxis(points)} caption={along === 'ping' ? 'Ping' : 'Distance'}
          active={at} onActive={setActive} />
      ) : <p className="hint">Nothing to show. Choose a setting above.</p>}
    </>
  )
}

type Values = Pick<ChartPoint, 'answered' | 'sent' | 'rssiMy' | 'rssiRemote' | 'snrMy' | 'snrRemote' | 'delay'>

const answeredText = ({ answered, sent }: Values, onePing: boolean) =>
  onePing ? (answered ? 'yes' : 'no') : `${answered} of ${sent}`

/** Values at a place on the chart, or of the whole latest test. */
function valuesAt({ latest, pings, byDistance }: Compared, along: Along, at: number | null): Values | undefined {
  if (at === null) {
    const delays = pings.flatMap((p) => p.delay ?? [])
    const delay = delays.length ? delays.reduce((a, b) => a + b, 0) / delays.length : null
    return {
      answered: latest.answered, sent: latest.sent, delay,
      rssiMy: latest.rssiPhone, rssiRemote: latest.rssiBase, snrMy: latest.snrPhone, snrRemote: latest.snrBase,
    }
  }
  if (along === 'ping') return pings.find((p) => p.at === at)
  const gap = (p: ChartPoint) => Math.abs(p.at - at)
  return byDistance.filter((p) => gap(p) <= NEAR_METRES).sort((a, b) => gap(a) - gap(b))[0]
}
