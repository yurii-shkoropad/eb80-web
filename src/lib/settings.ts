export type Band = 'sub' | '2g4'

export interface Settings {
  band: Band
  sf: number // spreading factor
  bw: number // bandwidth, Hz
  power: number // dBm
  freq?: number // Hz. Missing in older results and boards, which use the default one
}

interface BandInfo {
  label: string
  frequencies: { from: number; to: number } // Hz
  bandwidths: number[]
  powers: number[]
  defaults: Settings
}

// Must stay within what the firmware accepts (settingsValid in session.cpp)
export const BANDS: Record<Band, BandInfo> = {
  sub: {
    label: 'Sub-GHz',
    frequencies: { from: 710e6, to: 1030e6 },
    bandwidths: [62500, 125000, 250000],
    powers: [0, 5, 10, 14, 17, 20, 22],
    defaults: { band: 'sub', sf: 12, bw: 125000, power: 14, freq: 869.525e6 },
  },
  '2g4': {
    label: '2.4 GHz',
    frequencies: { from: 2400e6, to: 2500e6 },
    bandwidths: [203125, 406250, 812500],
    powers: [-10, 0, 5, 10, 12],
    defaults: { band: '2g4', sf: 12, bw: 406250, power: 10, freq: 2450e6 },
  },
}

export const SPREADING_FACTORS = [5, 6, 7, 8, 9, 10, 11, 12]

/** What the Start button tests. */
export interface TestPlan {
  settings: Settings
  pings: number
}

export const DEFAULT_PLAN: TestPlan = { settings: BANDS.sub.defaults, pings: 10 }

export const frequencyOf = (s: Settings) => s.freq ?? BANDS[s.band].defaults.freq!

export const formatFrequency = (hz: number) => `${hz / 1e6} MHz`

const FREQUENCY_STEP = 5000

/** Reads what was typed, in MHz. Null if the board cannot use it. */
export function parseFrequency(text: string, band: Band) {
  const { from, to } = BANDS[band].frequencies
  const hz = Math.round((Number(text.trim().replace(',', '.')) * 1e6) / FREQUENCY_STEP) * FREQUENCY_STEP
  return hz >= from && hz <= to ? hz : null
}

export const describe = (s: Settings) =>
  `${formatFrequency(frequencyOf(s))}, SF${s.sf}, ${s.bw / 1000} kHz, ${s.power} dBm`

export const sameSettings = (a: Settings, b: Settings) =>
  a.band === b.band && frequencyOf(a) === frequencyOf(b) && a.sf === b.sf && a.bw === b.bw && a.power === b.power

const PACKET_BYTES = 12 // sizeof(Packet) in session.cpp

/** Time to send one packet, ms. LoRa formula from Semtech, coding rate 4/7. */
export function airtimeMs({ sf, bw }: Settings) {
  const symbolMs = (2 ** sf / bw) * 1000
  const lowRate = symbolMs > 16 ? 2 : 0
  const bits = 8 * PACKET_BYTES - 4 * sf + 44
  const payload = 8 + Math.max(Math.ceil(bits / (4 * (sf - lowRate))) * 7, 0)
  return (12.25 + payload) * symbolMs
}

/** Rough duration of a test including changing the settings, seconds. */
export const testSeconds = (s: Settings, pings: number) =>
  4 + (pings * (2 * airtimeMs(s) + 120)) / 1000

/** For example "869.525 MHz, SF12, 125 kHz, 14 dBm, 10 pings, about 40 s". */
export function describePlan({ settings, pings }: TestPlan) {
  const seconds = testSeconds(settings, pings)
  const time = seconds < 60 ? `${Math.ceil(seconds / 10) * 10} s` : `${Math.round(seconds / 60)} min`
  return `${describe(settings)}, ${pings} pings, about ${time}`
}
