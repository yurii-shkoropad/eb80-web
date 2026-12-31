import { useState } from 'react'
import { useSize } from '../hooks/useSize.ts'
import type { ChartPoint, XAxis } from '../lib/chart.ts'

const LEFT = 38
const RIGHT = 12
const SIGNAL = { top: 22, height: 96 }
const ANSWERED = { top: 158, height: 44 }
const HEIGHT = 224
const CAPTION_HEIGHT = 16
const MAX_DOT = 5

const BOARDS = [
  { key: 'rssiMy', name: 'My board', className: 'my' },
  { key: 'rssiRemote', name: 'Remote board', className: 'remote' },
] as const

interface Props {
  name: string
  points: ChartPoint[]
  axis: XAxis // distance or number of the ping
  caption?: string // under the horizontal axis
  signal: number[] // values on the signal axis, dBm
}

/** Signal and answered pings, one above the other on the same horizontal axis. */
export function SettingChart({ name, points, axis, caption, signal }: Props) {
  const [box, setBox] = useState<HTMLElement | null>(null)
  const { width } = useSize(box)
  const [active, setActive] = useState<number | null>(null)
  const point = active === null ? null : points[active]

  const x = (at: number) => LEFT + ((at - axis.from) / (axis.to - axis.from)) * (width - LEFT - RIGHT)
  const [low, high] = [signal[0], signal.at(-1)!]
  const ySignal = (dbm: number) => SIGNAL.top + ((high - dbm) / (high - low)) * SIGNAL.height
  const yAnswered = (share: number) => ANSWERED.top + (1 - share) * ANSWERED.height
  const line = (dots: { x: number; y: number }[]) => dots.map((d) => `${d.x},${d.y}`).join(' ')

  function pointAt(e: React.PointerEvent) {
    const at = e.clientX - box!.getBoundingClientRect().left
    const gaps = points.map((p) => Math.abs(x(p.at) - at))
    setActive(gaps.indexOf(Math.min(...gaps)))
  }

  function moveWithKeys(e: React.KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!step) return
    e.preventDefault()
    setActive(Math.min(points.length - 1, Math.max(0, (active ?? (step > 0 ? -1 : points.length)) + step)))
  }

  const byPing = points[0].run !== undefined
  // Smaller dots when there are many pings
  const dot = byPing ? Math.min(MAX_DOT, Math.max(1.5, (x(2) - x(1)) * 0.35)) : MAX_DOT
  const circle = (d: { x: number; y: number }) =>
    <circle key={d.x} cx={d.x} cy={d.y} r={dot} style={{ strokeWidth: dot < MAX_DOT ? 0 : 2 }} />
  const runs = [...new Set(points.map((p) => p.run))].map((run) => points.filter((p) => p.run === run))
  const answered = points.map((p) => ({ x: x(p.at), y: yAnswered(p.answered / p.sent) }))
  return (
    <div ref={setBox} className="chart" tabIndex={0} role="group" aria-label={`Chart of ${name}. The table below has the same tests.`}
      onPointerMove={pointAt} onPointerDown={pointAt} onPointerLeave={() => setActive(null)}
      onKeyDown={moveWithKeys} onBlur={() => setActive(null)}>
      {width > 0 && (
        <svg width={width} height={HEIGHT + (caption ? CAPTION_HEIGHT : 0)} aria-hidden="true">
          <text x={0} y={12}>Signal, dBm</text>
          {signal.map((dbm) => (
            <g key={dbm}>
              <line className="gridline" x1={LEFT} x2={width - RIGHT} y1={ySignal(dbm)} y2={ySignal(dbm)} />
              <text className="end" x={LEFT - 6} y={ySignal(dbm) + 4}>{dbm}</text>
            </g>
          ))}
          <text x={0} y={ANSWERED.top - 14}>Answered</text>
          {[0, 1].map((share) => (
            <g key={share}>
              <line className="gridline" x1={LEFT} x2={width - RIGHT} y1={yAnswered(share)} y2={yAnswered(share)} />
              <text className="end" x={LEFT - 6} y={yAnswered(share) + 4}>{byPing ? ['No', 'Yes'][share] : `${share * 100}%`}</text>
            </g>
          ))}
          {axis.ticks.map((at) => (
            <text key={at} className={at === axis.from ? '' : at === axis.to ? 'end' : 'middle'}
              x={at === axis.to ? width : x(at)} y={HEIGHT - 4}>
              {axis.format(at)}
            </text>
          ))}

          {caption && <text className="middle" x={(LEFT + width - RIGHT) / 2} y={HEIGHT + CAPTION_HEIGHT - 4}>{caption}</text>}
          {runs.slice(1).map(([first]) => (
            <line key={first.at} className="gridline" x1={x(first.at - 0.5)} x2={x(first.at - 0.5)} y1={SIGNAL.top} y2={ANSWERED.top + ANSWERED.height} />
          ))}

          {point && <line className="crosshair" x1={x(point.at)} x2={x(point.at)} y1={SIGNAL.top} y2={ANSWERED.top + ANSWERED.height} />}

          {BOARDS.map(({ key, className }) => {
            const lines = runs.map((run) => run.flatMap((p) => {
              const dbm = p[key]
              return dbm === null ? [] : [{ x: x(p.at), y: ySignal(dbm) }]
            }))
            return (
              <g key={key} className={`series ${className}`}>
                {lines.map((dots, i) => <polyline key={i} points={line(dots)} />)}
                {lines.flat().map(circle)}
              </g>
            )
          })}
          <g className="series answered">
            {!byPing && <polyline points={line(answered)} />}
            {answered.map(circle)}
          </g>
        </svg>
      )}
      {point && (
        <div className="tooltip" role="status" style={x(point.at) > width / 2
          ? { right: width - x(point.at) + 12 } : { left: x(point.at) + 12 }}>
          <strong>{point.title}</strong>{point.tests > 1 && `, ${point.tests} tests`}
          {point.time && <div>{point.time}</div>}
          {BOARDS.map(({ key, name: board, className }) => (
            <div key={key}><i className={`key ${className}`} />{board} <b>{point[key]?.toFixed(1) ?? '–'}</b></div>
          ))}
          <div><i className="key answered" />Answered <b>{byPing ? ['no', 'yes'][point.answered] : `${point.answered} of ${point.sent}`}</b></div>
        </div>
      )}
    </div>
  )
}
