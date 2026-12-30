import { metresBetween, type Position } from './place.ts'
import type { Summary } from './results.ts'
import { describe } from './settings.ts'

/** A place where one or more tests were made, shown as one point on the map. */
export interface Stop {
  id: string // run of the first test made here
  position: Position
  runs: Summary[] // newest first
}

const SAME_PLACE_METRES = 20

/** Tests without a GPS position cannot be on the map and are left out. */
export function groupStops(summaries: Summary[]): Stop[] {
  const stops: Stop[] = []
  for (const run of summaries.toReversed()) { // oldest first, so that ids stay the same
    const { position } = run
    if (!position) continue
    const stop = stops.find((s) => metresBetween(s.position, position) <= SAME_PLACE_METRES)
    if (stop) stop.runs.unshift(run)
    else stops.push({ id: run.run, position, runs: [run] })
  }
  return stops
}

export type Quality = 'good' | 'weak' | 'none'

export function qualityOf(runs: Summary[]): Quality {
  const share = answeredShare(runs)
  return share >= 0.9 ? 'good' : share > 0 ? 'weak' : 'none'
}

function answeredShare(runs: Summary[]) {
  const sent = runs.reduce((n, r) => n + r.sent, 0)
  return sent ? runs.reduce((n, r) => n + r.answered, 0) / sent : 0
}

/**
 * Text on a point. Signals of different settings cannot be compared, so all settings
 * together show the answered pings, and a single one shows its newest signal.
 */
export function stopLabel(runs: Summary[], singleSettings: boolean) {
  const rssi = runs[0].rssiPhone
  if (singleSettings && rssi !== null) return `${Math.round(rssi)} dBm`
  return `${Math.round(answeredShare(runs) * 100)}%`
}

/** Settings that have results, for the filter. */
export const testedSettings = (summaries: Summary[]) =>
  [...new Set(summaries.map((s) => describe(s.settings)))].sort()
