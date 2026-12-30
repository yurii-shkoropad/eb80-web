import { useState } from 'react'
import { useSize } from '../hooks/useSize.ts'
import type { Axes, ChartPoint } from '../lib/chart.ts'
import { formatDistance } from '../lib/place.ts'

const LEFT = 38
const RIGHT = 12
const SIGNAL = { top: 22, height: 96 }
const ANSWERED = { top: 158, height: 44 }
const HEIGHT = 224

const BOARDS = [
  { key: 'rssiMy', name: 'My board', className: 'my' },
  { key: 'rssiRemote', name: 'Remote board', className: 'remote' },
] as const

/** Signal and answered pings against distance, one above the other on the same distance axis. */
export function SettingChart({ name, points, axes }: { name: string; points: ChartPoint[]; axes: Axes }) {
  const [box, setBox] = useState<HTMLElement | null>(null)
  const { width } = useSize(box)
  const [active, setActive] = useState<number | null>(null)
  const point = active === null ? null : points[active]

  const x = (metres: number) => LEFT + (metres / axes.distance.at(-1)!) * (width - LEFT - RIGHT)
  const [low, high] = [axes.signal[0], axes.signal.at(-1)!]
  const ySignal = (dbm: number) => SIGNAL.top + ((high - dbm) / (high - low)) * SIGNAL.height
  const yAnswered = (share: number) => ANSWERED.top + (1 - share) * ANSWERED.height
  const line = (dots: { x: number; y: number }[]) => dots.map((d) => `${d.x},${d.y}`).join(' ')

  function pointAt(e: React.PointerEvent) {
    const at = e.clientX - box!.getBoundingClientRect().left
    const distances = points.map((p) => Math.abs(x(p.distance) - at))
    setActive(distances.indexOf(Math.min(...distances)))
  }

  function moveWithKeys(e: React.KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!step) return
    e.preventDefault()
    setActive(Math.min(points.length - 1, Math.max(0, (active ?? (step > 0 ? -1 : points.length)) + step)))
  }

  const answered = points.map((p) => ({ x: x(p.distance), y: yAnswered(p.answered / p.sent) }))
  return (
    <div ref={setBox} className="chart" tabIndex={0} role="group" aria-label={`Chart of ${name}. The table below has the same tests.`}
      onPointerMove={pointAt} onPointerDown={pointAt} onPointerLeave={() => setActive(null)}
      onKeyDown={moveWithKeys} onBlur={() => setActive(null)}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} aria-hidden="true">
          <text x={0} y={12}>Signal, dBm</text>
          {axes.signal.map((dbm) => (
            <g key={dbm}>
              <line className="gridline" x1={LEFT} x2={width - RIGHT} y1={ySignal(dbm)} y2={ySignal(dbm)} />
              <text className="end" x={LEFT - 6} y={ySignal(dbm) + 4}>{dbm}</text>
            </g>
          ))}
          <text x={0} y={ANSWERED.top - 14}>Answered</text>
          {[0, 1].map((share) => (
            <g key={share}>
              <line className="gridline" x1={LEFT} x2={width - RIGHT} y1={yAnswered(share)} y2={yAnswered(share)} />
              <text className="end" x={LEFT - 6} y={yAnswered(share) + 4}>{share * 100}%</text>
            </g>
          ))}
          {axes.distance.map((metres, i) => (
            <text key={metres} className={i === 0 ? '' : i === axes.distance.length - 1 ? 'end' : 'middle'}
              x={i === axes.distance.length - 1 ? width : x(metres)} y={HEIGHT - 4}>
              {formatDistance(metres)}
            </text>
          ))}

          {point && <line className="crosshair" x1={x(point.distance)} x2={x(point.distance)} y1={SIGNAL.top} y2={ANSWERED.top + ANSWERED.height} />}

          {BOARDS.map(({ key, className }) => {
            const dots = points.flatMap((p) => {
              const dbm = p[key]
              return dbm === null ? [] : [{ x: x(p.distance), y: ySignal(dbm) }]
            })
            return (
              <g key={key} className={`series ${className}`}>
                <polyline points={line(dots)} />
                {dots.map((d) => <circle key={d.x} cx={d.x} cy={d.y} r={5} />)}
              </g>
            )
          })}
          <g className="series answered">
            <polyline points={line(answered)} />
            {answered.map((d) => <circle key={d.x} cx={d.x} cy={d.y} r={5} />)}
          </g>
        </svg>
      )}
      {point && (
        <div className="tooltip" role="status" style={x(point.distance) > width / 2
          ? { right: width - x(point.distance) + 12 } : { left: x(point.distance) + 12 }}>
          <strong>{formatDistance(point.distance)}</strong>{point.tests > 1 && `, ${point.tests} tests`}
          {BOARDS.map(({ key, name: board, className }) => (
            <div key={key}><i className={`key ${className}`} />{board} <b>{point[key]?.toFixed(1) ?? '–'}</b></div>
          ))}
          <div><i className="key answered" />Answered <b>{point.answered} of {point.sent}</b></div>
        </div>
      )}
    </div>
  )
}
