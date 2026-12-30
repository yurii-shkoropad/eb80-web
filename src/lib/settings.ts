export type Band = 'sub' | '2g4'

export interface Settings {
  band: Band
  sf: number // spreading factor
  bw: number // bandwidth, Hz
  power: number // dBm
}

interface BandInfo {
  label: string
  bandwidths: number[]
  powers: number[]
  defaults: Settings
}

// Must stay within what the firmware accepts (settingsValid in session.cpp)
export const BANDS: Record<Band, BandInfo> = {
  sub: {
    label: '869 MHz',
    bandwidths: [62500, 125000, 250000],
    powers: [0, 5, 10, 14, 17, 20, 22],
    defaults: { band: 'sub', sf: 12, bw: 125000, power: 14 },
  },
  '2g4': {
    label: '2.4 GHz',
    bandwidths: [203125, 406250, 812500],
    powers: [-10, 0, 5, 10, 12],
    defaults: { band: '2g4', sf: 12, bw: 406250, power: 10 },
  },
}

export const SPREADING_FACTORS = [5, 6, 7, 8, 9, 10, 11, 12]

/** What the Start button tests: every setting that is on, one after another. */
export interface TestPlan {
  list: { settings: Settings; on: boolean }[]
  pings: number // for each of the settings
}

export const DEFAULT_PLAN: TestPlan = {
  list: [
    { settings: { band: 'sub', sf: 12, bw: 125000, power: 14 }, on: true },
    { settings: { band: 'sub', sf: 10, bw: 125000, power: 14 }, on: false },
    { settings: { band: 'sub', sf: 9, bw: 125000, power: 14 }, on: true },
    { settings: { band: 'sub', sf: 7, bw: 125000, power: 14 }, on: true },
    { settings: { band: 'sub', sf: 7, bw: 250000, power: 14 }, on: false },
    { settings: { band: '2g4', sf: 12, bw: 203125, power: 10 }, on: true },
    { settings: { band: '2g4', sf: 7, bw: 812500, power: 10 }, on: true },
  ],
  pings: 10,
}

export const describe = (s: Settings) =>
  `${BANDS[s.band].label}, SF${s.sf}, ${s.bw / 1000} kHz, ${s.power} dBm`

export const sameSettings = (a: Settings, b: Settings) =>
  a.band === b.band && a.sf === b.sf && a.bw === b.bw && a.power === b.power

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

export const plannedSettings = (plan: TestPlan) => plan.list.filter((item) => item.on).map((item) => item.settings)

/** For example "5 settings, 10 pings each, about 2 min". */
export function describePlan(plan: TestPlan) {
  const list = plannedSettings(plan)
  if (!list.length) return 'Nothing to test is ticked'
  const seconds = list.reduce((sum, s) => sum + testSeconds(s, plan.pings), 0)
  const time = seconds < 60 ? `${Math.ceil(seconds / 10) * 10} s` : `${Math.round(seconds / 60)} min`
  return list.length === 1 ? `${describe(list[0])}, ${plan.pings} pings, about ${time}`
    : `${list.length} settings, ${plan.pings} pings each, about ${time}`
}
