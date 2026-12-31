import { useState } from 'react'
import { useSize } from '../hooks/useSize.ts'
import type { ChartPoint, XAxis } from '../lib/chart.ts'

const LEFT = 38
const RIGHT = 12
const TITLE = 22
const GAP = 18
const MAX_DOT = 5

export interface Line {
  name: string
  className: string // colour
  points: ChartPoint[]
}

export interface Panel {
  title: string
  height: number
  ticks: number[]
  format?(tick: number): string
  value(point: ChartPoint): number | null | undefined
}

interface Props {
  name: string
  lines: Line[]
  panels: Panel[] // one above the other
  axis: XAxis
  caption: string
  active: number | null // chosen place on the horizontal axis
  onActive(at: number | null): void
}

/** Several lines on the same axes. The values of the chosen place are shown by the parent. */
export function CompareChart({ name, lines, panels, axis, caption, active, onActive }: Props) {
  const [box, setBox] = useState<HTMLElement | null>(null)
  const { width } = useSize(box)
  const places = [...new Set(lines.flatMap((l) => l.points.map((p) => p.at)))].sort((a, b) => a - b)

  const x = (at: number) => LEFT + ((at - axis.from) / (axis.to - axis.from)) * (width - LEFT - RIGHT)
  const tops = panels.map((_, i) => TITLE + panels.slice(0, i).reduce((sum, p) => sum + p.height + TITLE + GAP, 0))
  const bottom = tops.at(-1)! + panels.at(-1)!.height
  // Smaller dots when the points of a line are close to each other
  const space = Math.min(...lines.flatMap(({ points }) => points.slice(1).map((p, i) => x(p.at) - x(points[i].at))), Infinity)
  const dot = Math.min(MAX_DOT, Math.max(1.5, space * 0.35))

  function pointAt(e: React.PointerEvent) {
    const at = e.clientX - box!.getBoundingClientRect().left
    const gaps = places.map((p) => Math.abs(x(p) - at))
    onActive(places[gaps.indexOf(Math.min(...gaps))] ?? null)
  }

  function moveWithKeys(e: React.KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!step || !places.length) return
    e.preventDefault()
    const from = active === null ? (step > 0 ? -1 : places.length) : places.indexOf(active)
    onActive(places[Math.min(places.length - 1, Math.max(0, from + step))])
  }

  return (
    <div ref={setBox} className="chart" tabIndex={0} role="group" aria-label={`${name}. The table above has the values.`}
      onPointerMove={pointAt} onPointerDown={pointAt} onPointerLeave={() => onActive(null)}
      onKeyDown={moveWithKeys} onBlur={() => onActive(null)}>
      {width > 0 && (
        <svg width={width} height={bottom + 38} aria-hidden="true">
          {axis.ticks.map((at) => (
            <text key={at} className={at === axis.from ? '' : at === axis.to ? 'end' : 'middle'}
              x={at === axis.to ? width : x(at)} y={bottom + 18}>
              {axis.format(at)}
            </text>
          ))}
          <text className="middle" x={(LEFT + width - RIGHT) / 2} y={bottom + 34}>{caption}</text>
          {active !== null && <line className="crosshair" x1={x(active)} x2={x(active)} y1={TITLE} y2={bottom} />}

          {panels.map(({ title, height, ticks, format = String, value }, i) => {
            const [low, high] = [ticks[0], ticks.at(-1)!]
            const y = (v: number) => tops[i] + ((high - v) / (high - low)) * height
            return (
              <g key={title}>
                <text x={0} y={tops[i] - 10}>{title}</text>
                {ticks.map((tick) => (
                  <g key={tick}>
                    <line className="gridline" x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} />
                    <text className="end" x={LEFT - 6} y={y(tick) + 4}>{format(tick)}</text>
                  </g>
                ))}
                {lines.map(({ name: line, className, points }) => {
                  const dots = points.flatMap((p) => {
                    const v = value(p) ?? null
                    return v === null ? [] : [{ x: x(p.at), y: y(v) }]
                  })
                  return (
                    <g key={line} className={`series ${className}`}>
                      <polyline points={dots.map((d) => `${d.x},${d.y}`).join(' ')} />
                      {dots.map((d) => <circle key={d.x} cx={d.x} cy={d.y} r={dot} style={{ strokeWidth: dot < MAX_DOT ? 0 : 2 }} />)}
                    </g>
                  )
                })}
              </g>
            )
          })}
        </svg>
      )}
    </div>
  )
}
