export type Band = 'sub' | '2g4'

export interface Settings {
  band: Band
  sf: number // spreading factor, or FLRC
  bw: number // bandwidth, Hz. In FLRC the bit rate, bit/s
  power: number // dBm
  freq?: number // Hz. Missing in older results and boards, which use the default one
}

export const FLRC = 0 // in place of a spreading factor: the FLRC mode, not LoRa

export const isFlrc = (s: Settings) => s.sf === FLRC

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
export const BIT_RATES = [260e3, 325e3, 520e3, 650e3, 1040e3, 1300e3, 2080e3, 2600e3] // FLRC, both bands

/** The same settings in LoRa or FLRC, starting with what reaches furthest. */
export function withMode(s: Settings, flrc: boolean): Settings {
  const { sf, bw } = flrc ? { sf: FLRC, bw: BIT_RATES[0] } : BANDS[s.band].defaults
  return { ...s, sf, bw }
}

/** Another band with its usual frequency, bandwidth and power. */
export function withBand(s: Settings, band: Band): Settings {
  const { defaults } = BANDS[band]
  return { ...defaults, sf: s.sf, bw: isFlrc(s) ? s.bw : defaults.bw }
}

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

export const formatBitRate = (rate: number) => `${rate / 1000} kbps`

/** The parts of a setting, in the order they are shown. */
export const PARTS: ((s: Settings) => string)[] = [
  (s) => formatFrequency(frequencyOf(s)),
  (s) => (isFlrc(s) ? 'FLRC' : `SF${s.sf}`),
  (s) => (isFlrc(s) ? formatBitRate(s.bw) : `${s.bw / 1000} kHz`),
  (s) => `${s.power} dBm`,
]

export const describe = (s: Settings) => PARTS.map((part) => part(s)).join(', ')

export const sameSettings = (a: Settings, b: Settings) =>
  a.band === b.band && frequencyOf(a) === frequencyOf(b) && a.sf === b.sf && a.bw === b.bw && a.power === b.power

const PACKET_BYTES = 12 // sizeof(Packet) in session.cpp

/** Time to send one packet, ms. LoRa formula from Semtech, coding rate 4/7. */
export function airtimeMs({ sf, bw }: Settings) {
  if (sf === FLRC) return ((85 + 2 * (8 * PACKET_BYTES + 28)) / bw) * 1000 // see radioAirtimeMs in the firmware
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
