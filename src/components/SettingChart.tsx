import { useState } from 'react'
import { delayTicks, type ChartPoint, type XAxis } from '../lib/chart.ts'
import { Chart, type Line, type Panel } from './Chart.tsx'

const BOARDS = [
  { rssi: 'rssiMy', snr: 'snrMy', name: 'My board', className: 'my' },
  { rssi: 'rssiRemote', snr: 'snrRemote', name: 'Remote', className: 'remote' },
] as const

interface Props {
  name: string
  points: ChartPoint[]
  axis: XAxis // distance or number of the ping
  caption: string // under the horizontal axis
  rssi: number[] // values on the RSSI axis, dBm
  snr: number[] // values on the SNR axis, dB
}

/** RSSI and SNR at both boards, delay and answered pings of one setting. */
export function SettingChart({ name, points, axis, caption, rssi, snr }: Props) {
  const [active, setActive] = useState<number | null>(null)
  const point = points.find((p) => p.at === active)
  const byPing = points[0].run !== undefined

  // The lines stop between tests
  const runs = [...new Set(points.map((p) => p.run))].map((run) => points.filter((p) => p.run === run))
  const lines = (className: string, value: (p: ChartPoint) => number | null | undefined): Line[] =>
    runs.map((run) => ({ className, dots: run.map((p) => ({ at: p.at, value: value(p) })) }))

  const panels: Panel[] = [
    { title: 'RSSI, dBm', height: 96, ticks: rssi, lines: BOARDS.flatMap((b) => lines(b.className, (p) => p[b.rssi])) },
    { title: 'SNR, dB', height: 66, ticks: snr, lines: BOARDS.flatMap((b) => lines(b.className, (p) => p[b.snr])) },
  ]
  if (byPing) {
    panels.push(
      { title: 'Delay, ms', height: 44, ticks: delayTicks(points), lines: lines('', (p) => p.delay) },
      {
        title: 'Answered', height: 44, ticks: [0, 1], format: (v) => (v ? 'Yes' : 'No'),
        lines: lines('', (p) => p.answered).map((line) => ({ ...line, dotsOnly: true })),
      },
    )
  } else {
    panels.push({
      title: 'Answered', height: 44, ticks: [0, 100], format: (v) => `${v}%`, lines: lines('', (p) => (p.answered / p.sent) * 100),
    })
  }

  return (
    <Chart label={`Chart of ${name}. The table below has the same tests.`} panels={panels} axis={axis} caption={caption}
      breaks={runs.slice(1).map(([first]) => first.at - 0.5)} active={active} onActive={setActive}
      tooltip={point && (
        <>
          <strong>{point.title}</strong>{point.tests > 1 && `, ${point.tests} tests`}
          {point.time && <div>{point.time}</div>}
          <div className="tooltip-values">
            <span /><span>RSSI</span><span>SNR</span>
            {BOARDS.map((b) => [
              <span key={b.name}><i className={`key ${b.className}`} />{b.name}</span>,
              <b key={b.rssi}>{point[b.rssi]?.toFixed(1) ?? '–'}</b>,
              <b key={b.snr}>{point[b.snr]?.toFixed(1) ?? '–'}</b>,
            ])}
          </div>
          {byPing && <div>Delay <b>{point.delay == null ? '–' : `${point.delay} ms`}</b></div>}
          <div>Answered <b>{byPing ? (point.answered ? 'yes' : 'no') : `${point.answered} of ${point.sent}`}</b></div>
        </>
      )} />
  )
}
