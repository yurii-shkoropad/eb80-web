import type { Place, Position } from './place.ts'
import type { PingReport } from './protocol.ts'
import { frequencyOf, isFlrc, type Settings } from './settings.ts'

/** One row per ping, or one "no_link" row if the remote board could not be reached at all. */
export interface Row {
  time: string
  run: string // same for all pings of one test
  settings: Settings
  place: Place
  ping: PingReport | 'no_link'
}

export interface Summary {
  run: string
  time: string
  settings: Settings
  distance: number | null
  position: Position | null
  sent: number
  answered: number
  noLink: boolean
  rssiPhone: number | null
  rssiBase: number | null
  snrPhone: number | null
  snrBase: number | null
}

function average(values: (number | null)[]) {
  const known = values.filter((v) => v !== null)
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null
}

/** One line per test, newest first. */
export function summarize(rows: Row[]): Summary[] {
  const runs = new Map<string, Row[]>()
  for (const row of rows) runs.set(row.run, [...(runs.get(row.run) ?? []), row])

  return [...runs.values()].reverse().map((pings) => {
    const answered = pings.map((r) => r.ping).filter((p) => p !== 'no_link').filter((p) => p.answered)
    const [first] = pings
    return {
      run: first.run,
      time: first.time,
      settings: first.settings,
      distance: first.place.distance,
      position: first.place.position,
      sent: pings.length,
      answered: answered.length,
      noLink: first.ping === 'no_link',
      rssiPhone: average(answered.map((p) => p.rssiPhone)),
      rssiBase: average(answered.map((p) => p.rssiBase)),
      snrPhone: average(answered.map((p) => p.snrPhone)),
      snrBase: average(answered.map((p) => p.snrBase)),
    }
  })
}

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleString([], { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

type Cell = string | number | null | undefined

const COLUMNS: [string, (row: Row) => Cell][] = [
  ['time', (r) => r.time],
  ['run', (r) => r.run],
  ['distance_m', (r) => r.place.distance],
  ['distance_from', (r) => r.place.distanceFrom],
  ['lat', (r) => r.place.position?.lat],
  ['lon', (r) => r.place.position?.lon],
  ['gps_accuracy_m', ({ place: { position } }) => position && !position.onMap ? Math.round(position.accuracy) : null],
  ['note', (r) => r.place.note],
  ['band', (r) => r.settings.band],
  ['frequency_hz', (r) => frequencyOf(r.settings)],
  ['mode', (r) => (isFlrc(r.settings) ? 'FLRC' : 'LoRa')],
  ['sf', (r) => (isFlrc(r.settings) ? null : r.settings.sf)],
  ['bandwidth_hz', (r) => (isFlrc(r.settings) ? null : r.settings.bw)],
  ['bit_rate', (r) => (isFlrc(r.settings) ? r.settings.bw : null)],
  ['power_dbm', (r) => r.settings.power],
  ['result', (r) => (r.ping === 'no_link' ? 'no_link' : r.ping.answered ? 'ok' : 'lost')],
  ['rtt_ms', (r) => answer(r)?.rttMs],
  ['rssi_my_dbm', (r) => answer(r)?.rssiPhone],
  ['snr_my_db', (r) => answer(r)?.snrPhone],
  ['rssi_remote_dbm', (r) => answer(r)?.rssiBase],
  ['snr_remote_db', (r) => answer(r)?.snrBase],
]

const answer = ({ ping }: Row) => (ping !== 'no_link' && ping.answered ? ping : null)

function csvCell(value: Cell) {
  const text = String(value ?? '')
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function toCsv(rows: Row[]) {
  const lines: Cell[][] = [COLUMNS.map(([name]) => name), ...rows.map((r) => COLUMNS.map(([, get]) => get(r)))]
  return lines.map((cells) => cells.map(csvCell).join(',') + '\r\n').join('')
}

/** Opens the share menu on a phone, downloads the file on a computer. */
export async function saveCsv(rows: Row[]) {
  const name = `range-test-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.csv`
  const file = new File([toCsv(rows)], name, { type: 'text/csv' })
  if (/Android/i.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return // menu closed
    }
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
