import { FLRC, type Band, type Settings } from './settings.ts'

export type PingReport =
  | { answered: false }
  | {
      answered: true
      rttMs: number
      // Stored in the results, so the names stay: phone is my board, base the remote one
      rssiPhone: number
      snrPhone: number | null // FLRC has no SNR
      rssiBase: number
      snrBase: number | null
    }

type Report =
  | { kind: 'settings'; settings: Settings }
  | { kind: 'ping'; ping: PingReport }
  | { kind: 'wait'; seconds: number }

const NUMBER = String.raw`(-?\d+(?:\.\d)?)`
const SETTINGS = /^CFG,(sub|2g4),(\d+|flrc),(\d+),(-?\d+),\d+(?:,(\d+))?$/
const SNR = `${NUMBER}?` // empty in FLRC
const LOST_PING = /^PING,\d+,0$/
const ANSWERED_PING = new RegExp(`^PING,\\d+,1,(\\d+),${NUMBER},${SNR},${NUMBER},${SNR}$`)
const WAIT = /^WAIT,(\d+)$/

/**
 * Reads a line from the board, see the output section of session.cpp. Lines that do
 * not match exactly are ignored, so damaged data never ends up in the results.
 */
export function parseLine(line: string): Report | null {
  let match = SETTINGS.exec(line)
  if (match) {
    const [, band, sf, bw, power, freq] = match
    const settings: Settings = { band: band as Band, sf: sf === 'flrc' ? FLRC : Number(sf), bw: Number(bw), power: Number(power) }
    if (freq) settings.freq = Number(freq)
    return { kind: 'settings', settings }
  }
  if (LOST_PING.test(line)) return { kind: 'ping', ping: { answered: false } }
  match = ANSWERED_PING.exec(line)
  if (match) {
    const [rttMs, rssiPhone, snrPhone, rssiBase, snrBase] = match.slice(1).map((text) => (text === undefined ? null : Number(text)))
    return { kind: 'ping', ping: { answered: true, rttMs: rttMs!, rssiPhone: rssiPhone!, snrPhone, rssiBase: rssiBase!, snrBase } }
  }
  match = WAIT.exec(line)
  return match && { kind: 'wait', seconds: Number(match[1]) }
}
