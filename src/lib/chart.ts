import type { Summary } from './results.ts'

/** All tests of one setting at about the same distance. */
export interface ChartPoint {
  distance: number
  tests: number
  sent: number
  answered: number
  rssiMy: number | null // average, null if nothing was answered
  rssiRemote: number | null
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
  return groups.map((group) => ({
    distance: group.distance,
    tests: group.runs.length,
    sent: sum(group.runs, (r) => r.sent),
    answered: sum(group.runs, (r) => r.answered),
    rssiMy: weightedAverage(group.runs, (r) => r.rssiPhone),
    rssiRemote: weightedAverage(group.runs, (r) => r.rssiBase),
  }))
}

const sum = (runs: Summary[], get: (run: Summary) => number) => runs.reduce((total, run) => total + get(run), 0)

/** Every answered ping counts the same. */
function weightedAverage(runs: Summary[], get: (run: Summary) => number | null) {
  const answered = sum(runs, (r) => r.answered)
  return answered ? sum(runs, (r) => (get(r) ?? 0) * r.answered) / answered : null
}

/** Round axis values that cover min to max in at most "count" steps. */
export function axisTicks(min: number, max: number, count: number) {
  const rough = Math.max(max - min, 1) / count
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((n) => n * power).find((s) => s >= rough)!
  const ticks = []
  for (let value = Math.floor(min / step) * step; ; value += step) {
    ticks.push(value)
    if (value >= max) return ticks
  }
}

/** Axes that all charts share, so that settings can be compared by eye. */
export function sharedAxes(points: ChartPoint[]) {
  const signals = points.flatMap((p) => [p.rssiMy, p.rssiRemote]).filter((v) => v !== null)
  return {
    distance: axisTicks(0, Math.max(50, ...points.map((p) => p.distance)), 4),
    signal: signals.length ? axisTicks(Math.min(...signals) - 2, Math.max(...signals) + 2, 4) : [-120, -80, -40],
  }
}

export type Axes = ReturnType<typeof sharedAxes>
