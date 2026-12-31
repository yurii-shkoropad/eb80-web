import { useState, type ReactNode } from 'react'
import { useSize } from '../hooks/useSize.ts'
import type { XAxis } from '../lib/chart.ts'

const LEFT = 38
const RIGHT = 12
const TITLE = 22
const GAP = 18
const MAX_DOT = 3
const TOOLTIP_WIDTH = 175 // about, so that it stays inside a narrow panel

export interface Line {
  className: string // colour
  dots: { at: number; value: number | null | undefined }[] // a gap without a value
  dotsOnly?: boolean
}

export interface Panel {
  title: string
  height: number
  ticks: number[]
  format?(tick: number): string
  lines: Line[]
}

interface Props {
  label: string // for screen readers
  panels: Panel[] // one above the other
  axis: XAxis
  caption: string
  breaks?: number[] // vertical lines
  active: number | null // chosen place on the horizontal axis
  onActive(at: number | null): void
  tooltip?: ReactNode // next to the chosen place
}

/** Panels with lines, all on the same horizontal axis. */
export function Chart({ label, panels, axis, caption, breaks = [], active, onActive, tooltip }: Props) {
  const [box, setBox] = useState<HTMLElement | null>(null)
  const { width } = useSize(box)
  const lines = panels.flatMap((p) => p.lines)
  const places = [...new Set(lines.flatMap((l) => l.dots.map((d) => d.at)))].sort((a, b) => a - b)

  const x = (at: number) => LEFT + ((at - axis.from) / (axis.to - axis.from)) * (width - LEFT - RIGHT)
  const tops = panels.map((_, i) => TITLE + panels.slice(0, i).reduce((sum, p) => sum + p.height + TITLE + GAP, 0))
  const bottom = tops.at(-1)! + panels.at(-1)!.height
  // Dots are only for values that no line can show. Smaller when they are close to each other
  const space = Math.min(...lines.flatMap(({ dots }) => dots.slice(1).map((d, i) => x(d.at) - x(dots[i].at))), Infinity)
  const radius = Math.min(MAX_DOT, Math.max(1.5, space * 0.35))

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
    <div ref={setBox} className="chart" tabIndex={0} role="group" aria-label={label}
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
          {breaks.map((at) => <line key={at} className="gridline" x1={x(at)} x2={x(at)} y1={TITLE} y2={bottom} />)}
          {active !== null && <line className="crosshair" x1={x(active)} x2={x(active)} y1={TITLE} y2={bottom} />}

          {panels.map(({ title, height, ticks, format = String, lines: panelLines }, i) => {
            const [low, high] = [ticks[0], ticks.at(-1)!]
            const y = (value: number) => tops[i] + ((high - value) / (high - low)) * height
            return (
              <g key={title}>
                <text x={0} y={tops[i] - 10}>{title}</text>
                {ticks.map((tick) => (
                  <g key={tick}>
                    <line className="gridline" x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} />
                    <text className="end" x={LEFT - 6} y={y(tick) + 4}>{format(tick)}</text>
                  </g>
                ))}
                {panelLines.map(({ className, dots, dotsOnly }, n) => {
                  const parts = dotsOnly ? dots.map((d) => [d]) : splitAtGaps(dots)
                  return (
                    <g key={n} className={`series ${className}`}>
                      {parts.map((part) => (part.length > 1
                        ? <polyline key={part[0].at} points={part.map((d) => `${x(d.at)},${y(d.value!)}`).join(' ')} />
                        : <circle key={part[0].at} cx={x(part[0].at)} cy={y(part[0].value!)} r={radius} />))}
                    </g>
                  )
                })}
              </g>
            )
          })}
        </svg>
      )}
      {active !== null && tooltip && (
        <div className="tooltip" role="status"
          style={x(active) > width / 2 ? { right: Math.min(width - x(active) + 12, width - TOOLTIP_WIDTH) }
            : { left: Math.min(x(active) + 12, width - TOOLTIP_WIDTH) }}>
          {tooltip}
        </div>
      )}
    </div>
  )
}

/** Pieces of a line between the places without a value. */
function splitAtGaps(dots: Line['dots']) {
  const parts: Line['dots'][] = [[]]
  for (const dot of dots) {
    if (dot.value == null) parts.push([])
    else parts.at(-1)!.push(dot)
  }
  return parts.filter((part) => part.length)
}
