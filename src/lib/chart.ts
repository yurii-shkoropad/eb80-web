import { formatDistance } from './place.ts'
import { formatTime, type Row, type Summary } from './results.ts'

/** One place on a chart: a distance, or one ping. */
export interface ChartPoint {
  at: number // metres, or the number of the ping
  title: string
  time?: string // only for pings
  run?: string // only for pings, the lines stop between tests
  tests: number
  sent: number
  answered: number
  rssiMy: number | null // average, null if nothing was answered
  rssiRemote: number | null
  snrMy: number | null
  snrRemote: number | null
  delay?: number | null // only for pings: ms from sending a ping to its answer
}

const SAME_DISTANCE_METRES = 20

/** Points sorted by distance. Tests without a distance are left out. */
export function pointsByDistance(runs: Summary[]): ChartPoint[] {
  const groups: { distance: number; runs: Summary[] }[] = []
  const known = runs.flatMap((run) => (run.distance === null ? [] : [{ distance: run.distance, run }]))
  for (const { distance, run } of known.sort((a, b) => a.distance - b.distance)) {
    const last = groups.at(-1)
    if (last && distance - last.distance <= SAME_DISTANCE_METRES) last.runs.push(run)
    else groups.push({ distance, runs: [run] })
  }
  return groups.map((group) => toPoint(group.distance, formatDistance(group.distance), group.runs))
}

/** Every ping, in the order they were sent. */
export function pointsByPing(rows: Row[]): ChartPoint[] {
  const runs = new Map<string, number>() // pings so far in each test
  return rows.map(({ run, time, place, ping }, i) => {
    const number = (runs.get(run) ?? 0) + 1
    runs.set(run, number)
    const answer = ping !== 'no_link' && ping.answered ? ping : null
    return {
      at: i + 1,
      title: (ping === 'no_link' ? 'No link' : `Ping ${number}`) + (place.distance === null ? '' : `, ${formatDistance(place.distance)}`),
      time: formatTime(time),
      run,
      tests: 1,
      sent: 1,
      answered: answer ? 1 : 0,
      rssiMy: answer?.rssiPhone ?? null,
      rssiRemote: answer?.rssiBase ?? null,
      snrMy: answer?.snrPhone ?? null,
      snrRemote: answer?.snrBase ?? null,
      delay: answer?.rttMs ?? null,
    }
  })
}

const toPoint = (at: number, title: string, runs: Summary[]): ChartPoint => ({
  at,
  title,
  tests: runs.length,
  sent: sum(runs, (r) => r.sent),
  answered: sum(runs, (r) => r.answered),
  rssiMy: weightedAverage(runs, (r) => r.rssiPhone),
  rssiRemote: weightedAverage(runs, (r) => r.rssiBase),
  snrMy: weightedAverage(runs, (r) => r.snrPhone),
  snrRemote: weightedAverage(runs, (r) => r.snrBase),
})

const sum = (runs: Summary[], get: (run: Summary) => number) => runs.reduce((total, run) => total + get(run), 0)

/** Every answered ping counts the same. */
function weightedAverage(all: Summary[], get: (run: Summary) => number | null) {
  const runs = all.filter((r) => get(r) !== null)
  const answered = sum(runs, (r) => r.answered)
  return answered ? sum(runs, (r) => (get(r) ?? 0) * r.answered) / answered : null
}

/** Heights of the charts, px. Enough for all values of an axis. */
export const HEIGHTS = { rssi: 190, snr: 165, delay: 150, answered: 90 }
export const ANSWERED_TICKS = [0, 25, 50, 75, 100] // %

/** Round axis values, at least 1 apart, that cover min to max in about "count" steps. */
export function axisTicks(min: number, max: number, count: number) {
  const rough = Math.max((max - min) / count, 1)
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((n) => n * power).find((s) => s >= rough)!
  const ticks = []
  for (let value = Math.floor(min / step) * step; ; value += step) {
    ticks.push(value)
    if (value >= max) return ticks
  }
}

export interface XAxis {
  from: number
  to: number
  ticks: number[]
  format(value: number): string
}

/** Shared by all distance charts, so that settings can be compared by eye. */
export function distanceAxis(points: ChartPoint[]): XAxis {
  const ticks = axisTicks(0, Math.max(50, ...points.map((p) => p.at)), 5)
  return { from: 0, to: ticks.at(-1)!, ticks, format: formatDistance }
}

const MAX_PING_LABELS = 10

/** Half a step of space on both sides, so that a single ping is in the middle. */
export function pingAxis(pings: number): XAxis {
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((n) => pings / n <= MAX_PING_LABELS) ?? 1000
  const ticks = Array.from({ length: Math.floor(pings / step) }, (_, i) => (i + 1) * step)
  return { from: 0.5, to: pings + 0.5, ticks, format: String }
}

/** From zero, so that the height shows how many times longer one delay is than another, with some space above the longest. */
export const delayTicks = (points: ChartPoint[], count: number) =>
  axisTicks(0, Math.max(10, ...points.map((p) => (p.delay ?? 0) * 1.05)), count)

/**
 * Much taller on the whole screen: the delay goes from about 40 ms (SF5) to 5 s (SF12),
 * and the short ones must not merge.
 */
export const delayPanel = (points: ChartPoint[]) => ({
  title: 'Delay, ms',
  height: HEIGHTS.delay,
  ticks: delayTicks(points, 6),
  fullScreen: { height: 400, ticks: delayTicks(points, 15) },
})

/** RSSI values that all charts share, dBm. */
export const rssiTicks = (points: ChartPoint[]) =>
  ticksAround(points.flatMap((p) => [p.rssiMy, p.rssiRemote]), 2, 8) ?? [-120, -80, -40]

/** FLRC has no SNR, so a chart of it would stay empty. */
export const hasSnr = (points: ChartPoint[]) =>
  points.some((p) => p.snrMy !== null || p.snrRemote !== null) || points.every((p) => !p.answered)

/** SNR values that all charts share, dB. */
export const snrTicks = (points: ChartPoint[]) =>
  ticksAround(points.flatMap((p) => [p.snrMy, p.snrRemote]), 1, 8) ?? [-20, -10, 0, 10]

function ticksAround(values: (number | null)[], margin: number, count: number) {
  const known = values.filter((v) => v !== null)
  return known.length ? axisTicks(Math.min(...known) - margin, Math.max(...known) + margin, count) : null
}
