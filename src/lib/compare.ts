import { pointsByDistance, pointsByPing, type ChartPoint } from './chart.ts'
import type { Row, Summary } from './results.ts'
import { describe, formatFrequency, frequencyOf, type Settings } from './settings.ts'

/** Results of one setting, drawn as one line. */
export interface Compared {
  name: string
  label: string // only what differs between the settings
  slot: number // decides the colour
  latest: Summary
  pings: ChartPoint[] // of the latest test
  byDistance: ChartPoint[] // of all tests
}

const PARTS: ((s: Settings) => string)[] = [
  (s) => formatFrequency(frequencyOf(s)), (s) => `SF${s.sf}`, (s) => `${s.bw / 1000} kHz`, (s) => `${s.power} dBm`,
]

/** What all settings have in common, and which parts are different. */
export function splitParts(settings: Settings[]) {
  const differs = PARTS.filter((part) => new Set(settings.map(part)).size > 1)
  const common = PARTS.filter((part) => !differs.includes(part)).map((part) => part(settings[0]))
  return { common: common.join(', '), label: (s: Settings) => differs.map((part) => part(s)).join(', ') }
}

/** "summaries" is newest first. */
export function compareSettings(rows: Row[], summaries: Summary[]) {
  // A new setting goes to the end of the list, so the others keep their colours
  const names = [...new Set(summaries.toReversed().map((s) => describe(s.settings)))]
  const latest = names.map((name) => summaries.find((s) => describe(s.settings) === name)!)
  const { common, label } = splitParts(latest.map((s) => s.settings))
  const compared = names.map((name, slot): Compared => ({
    name,
    label: label(latest[slot].settings),
    slot,
    latest: latest[slot],
    pings: pointsByPing(rows.filter((r) => r.run === latest[slot].run)),
    byDistance: pointsByDistance(summaries.filter((s) => describe(s.settings) === name)),
  }))
  return { common, compared: compared.sort((a, b) => bySettings(a.latest.settings, b.latest.settings)) }
}

const bySettings = (a: Settings, b: Settings) =>
  frequencyOf(a) - frequencyOf(b) || a.sf - b.sf || a.bw - b.bw || a.power - b.power
