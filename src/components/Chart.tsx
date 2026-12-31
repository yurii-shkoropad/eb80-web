import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useSize } from '../hooks/useSize.ts'
import type { XAxis } from '../lib/chart.ts'

const LEFT = 38
const RIGHT = 12
const TITLE = 22
const GAP = 32 // with a dividing line in the middle
const BELOW = 38 // values and caption of the horizontal axis
const LAST_VALUE_WIDTH = 58
const MAX_DOT = 3
const TOOLTIP_GAP = 12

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
  fullScreen?: { height: number; ticks: number[] } // instead of the normal ones
  lines: Line[]
}

interface DrawingProps {
  label: string // for screen readers
  panels: Panel[] // one above the other
  axis: XAxis
  caption: string
  breaks?: number[] // vertical lines
  active: number | null // chosen place on the horizontal axis
  onActive(at: number | null): void
  tooltip?: ReactNode // next to the chosen place
}

interface Props extends DrawingProps {
  title: string // of the full screen view
  controls: ReactNode // legend and choices, only in the full screen view
}

/** A chart with a button that opens it on the whole screen. */
export function Chart({ title, controls, ...drawing }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <div className="chart-box">
      <button className="icon-button expand" title="Full screen" aria-label={`Full screen: ${title}`} onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" /></svg>
      </button>
      <Drawing {...drawing} />
      {open && <FullScreen title={title} controls={controls} drawing={drawing} onClose={() => setOpen(false)} />}
    </div>
  )
}

function FullScreen({ title, controls, drawing, onClose }: {
  title: string, controls: ReactNode, drawing: DrawingProps, onClose(): void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [space, setSpace] = useState<HTMLElement | null>(null)
  const { height } = useSize(space)
  useEffect(() => dialog.current!.showModal(), [])
  return (
    // Escape closes only this dialog, not the panel behind it
    <dialog ref={dialog} className="full-screen" aria-label={title} onClose={onClose} onKeyDown={(e) => e.stopPropagation()}>
      <div className="full-screen-content">
        <header>
          <h2>{title}</h2>
          <button className="icon-button" title="Close" aria-label="Close" onClick={() => dialog.current!.close()}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <div className="full-screen-controls">{controls}</div>
        <div ref={setSpace} className="full-screen-chart"><Drawing {...drawing} fill={height} /></div>
      </div>
    </dialog>
  )
}

/** Panels with lines, all on the same horizontal axis. "fill" is the free height on the whole screen. */
function Drawing({ label, panels: normal, axis, caption, breaks = [], active, onActive, tooltip, fill }: DrawingProps & { fill?: number }) {
  const [box, setBox] = useState<HTMLElement | null>(null)
  const { width } = useSize(box)
  const given = fill !== undefined ? normal.map((p) => ({ ...p, ...p.fullScreen })) : normal
  // Taller panels if there is more space to fill, but never smaller than normal
  const between = given.length * TITLE + (given.length - 1) * GAP + BELOW
  const scale = Math.max(1, ((fill ?? 0) - between) / given.reduce((sum, p) => sum + p.height, 0))
  const panels = given.map((p) => ({ ...p, height: p.height * scale }))
  const lines = panels.flatMap((p) => p.lines)
  const places = [...new Set(lines.flatMap((l) => l.dots.map((d) => d.at)))].sort((a, b) => a - b)

  const x = (at: number) => LEFT + ((at - axis.from) / (axis.to - axis.from)) * (width - LEFT - RIGHT)
  const tops = panels.map((_, i) => TITLE + panels.slice(0, i).reduce((sum, p) => sum + p.height + TITLE + GAP, 0))
  const bottom = tops.at(-1)! + panels.at(-1)!.height
  // Dots are only for values that no line can show. Smaller when they are close to each other
  const space = Math.min(...lines.flatMap(({ dots }) => dots.slice(1).map((d, i) => x(d.at) - x(dots[i].at))), Infinity)
  const radius = Math.min(MAX_DOT, Math.max(1.5, space * 0.35))

  // The last value ends at the edge, so on a narrow chart it needs the place of the one before
  const hasRoom = (at: number) => at === axis.to || axis.ticks.at(-1) !== axis.to || x(axis.to) - x(at) > LAST_VALUE_WIDTH

  // Next to the chosen place, on the side with more space, and never outside the chart
  const tip = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!tip.current || active === null) return
    const own = tip.current.offsetWidth
    const left = x(active) > width / 2 ? x(active) - TOOLTIP_GAP - own : x(active) + TOOLTIP_GAP
    tip.current.style.left = `${Math.max(0, Math.min(left, width - own))}px`
  })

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
        <svg width={width} height={bottom + BELOW} aria-hidden="true">
          {axis.ticks.filter(hasRoom).map((at) => (
            <text key={at} className={at === axis.from ? '' : at === axis.to ? 'end' : 'middle'}
              x={at === axis.to ? width : x(at)} y={bottom + 18}>
              {axis.format(at)}
            </text>
          ))}
          <text className="middle" x={(LEFT + width - RIGHT) / 2} y={bottom + 34}>{caption}</text>
          {active !== null && <line className="crosshair" x1={x(active)} x2={x(active)} y1={TITLE} y2={bottom} />}

          {panels.map(({ title, height, ticks, format = String, lines: panelLines }, i) => {
            const [low, high] = [ticks[0], ticks.at(-1)!]
            const y = (value: number) => tops[i] + ((high - value) / (high - low)) * height
            return (
              <g key={title}>
                {i > 0 && <line className="divider" x1={0} x2={width} y1={tops[i] - TITLE - GAP / 2} y2={tops[i] - TITLE - GAP / 2} />}
                <text className="panel-title" x={0} y={tops[i] - 10}>{title}</text>
                {axis.ticks.map((at) => <line key={at} className="gridline" x1={x(at)} x2={x(at)} y1={tops[i]} y2={tops[i] + height} />)}
                {ticks.map((tick) => (
                  <g key={tick}>
                    <line className="gridline" x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} />
                    <text className="end" x={LEFT - 6} y={y(tick) + 4}>{format(tick)}</text>
                  </g>
                ))}
                <rect className="frame" x={LEFT} y={tops[i]} width={width - LEFT - RIGHT} height={height} />
                {breaks.map((at) => <line key={at} className="break" x1={x(at)} x2={x(at)} y1={tops[i]} y2={tops[i] + height} />)}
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
        <div ref={tip} className="tooltip" role="status">{tooltip}</div>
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
