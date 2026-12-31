import { expect, test } from 'vitest'
import { axisTicks, delayTicks, distanceAxis, hasSnr, pingAxis, pointsByDistance, pointsByPing, rssiTicks, snrTicks } from './chart.ts'
import { compareSettings } from './compare.ts'
import { metresBetween, placeFrom, type Position } from './place.ts'
import { parseLine } from './protocol.ts'
import { summarize, toCsv, type Row } from './results.ts'
import { airtimeMs, BANDS, DEFAULT_PLAN, describe, describePlan, FLRC, parseFrequency, sameSettings, withBand, withMode } from './settings.ts'
import { groupStops, qualityOf, stopLabel } from './stops.ts'

const at = (lat: number, lon: number): Position => ({ lat, lon, accuracy: 4.6, at: 0 })
const place = placeFrom(at(49.8427, 24.03), at(49.84, 24.03), 'desk, "test"')
const answered = { answered: true, rttMs: 2752, rssiPhone: -24.5, snrPhone: 9, rssiBase: -22.5, snrBase: 12 } as const
const row = (run: string, ping: Row['ping']): Row => ({ time: run, run, settings: BANDS.sub.defaults, place, ping })

test('airtime matches what the board reports', () => {
  // CFG lines from the real board
  expect(airtimeMs({ band: 'sub', sf: 12, bw: 125000, power: 14 })).toBeCloseTo(1351, -1)
  expect(airtimeMs({ band: 'sub', sf: 7, bw: 125000, power: 14 })).toBeCloseTo(49.5, 0)
  expect(airtimeMs({ band: '2g4', sf: 12, bw: 203125, power: 10 })).toBeCloseTo(831, -1)
})

test('distance', () => {
  expect(metresBetween(at(49.84, 24.03), at(49.8427, 24.03))).toBeCloseTo(300, 0)
  expect(place).toMatchObject({ distance: 300, distanceFrom: 'gps' })
  expect(placeFrom({ ...at(49.8427, 24.03), onMap: true }, at(49.84, 24.03), '')).toMatchObject({ distance: 300, distanceFrom: 'map' })
  expect(placeFrom(at(49.85, 24.03), null, '').distance).toBeNull()
})

test('summary, newest test first', () => {
  const [second, first] = summarize([
    row('1', answered), row('1', { answered: false }), row('1', { ...answered, rssiPhone: -26.5 }), row('2', 'no_link'),
  ])
  expect(first).toMatchObject({ run: '1', sent: 3, answered: 2, rssiPhone: -25.5, noLink: false })
  expect(second).toMatchObject({ run: '2', answered: 0, rssiPhone: null, noLink: true })
})

test('CSV', () => {
  const lines = toCsv([row('1', answered), row('1', { answered: false })]).split('\r\n')
  expect(lines).toHaveLength(4) // header, two rows, end of file
  expect(lines[1]).toBe('1,1,300,gps,49.8427,24.03,5,"desk, ""test""",sub,869525000,LoRa,12,125000,,14,ok,2752,-24.5,9,-22.5,12')
  expect(lines[2]).toMatch(/,lost,,,,,$/)
  const onMap = { ...row('1', answered), place: placeFrom({ ...at(49.8427, 24.03), onMap: true }, at(49.84, 24.03), '') }
  expect(toCsv([onMap])).toContain(',300,map,49.8427,24.03,,') // no GPS accuracy
})

test('reads lines from the board', () => {
  expect(parseLine('CFG,2g4,7,812500,-18,8')).toEqual({ kind: 'settings', settings: { band: '2g4', sf: 7, bw: 812500, power: -18 } })
  expect(parseLine('CFG,sub,7,125000,14,50,868100000')).toMatchObject({ settings: { sf: 7, freq: 868100000 } })
  expect(parseLine('PING,4,1,118,-22.5,15.0,-20.5,15.5')).toEqual({
    kind: 'ping', ping: { answered: true, rttMs: 118, rssiPhone: -22.5, snrPhone: 15, rssiBase: -20.5, snrBase: 15.5 },
  })
  expect(parseLine('PING,121,0')).toEqual({ kind: 'ping', ping: { answered: false } })
  expect(parseLine('WAIT,14')).toEqual({ kind: 'wait', seconds: 14 })
})

test('ignores damaged lines', () => {
  expect(parseLine('PING,225,1,2751,-23.5,10.3,-21.5PING,226,1,2751,-23.5,10.3,-21.5,10.2')).toBeNull()
  expect(parseLine('PING,225,1,2751,-23.5,10.3,-21.5')).toBeNull()
  expect(parseLine('3,-21.5,10.0')).toBeNull()
})

test('groups tests made at the same place into one stop', () => {
  const tests = summarize([row('1', answered), row('2', 'no_link'),
    { ...row('3', answered), place: placeFrom(at(49.85, 24.03), null, '') },
    { ...row('4', answered), place: { ...place, distance: 50, position: null } }]) // no GPS, not on the map
  const stops = groupStops(tests)
  expect(stops.map((s) => [s.id, s.runs.map((r) => r.run)])).toEqual([['1', ['2', '1']], ['3', ['3']]])
  expect(qualityOf(stops[0].runs)).toBe('weak')
  expect(stopLabel(stops[0].runs, false)).toBe('50%')
  expect(stopLabel(stops[1].runs, true)).toMatch(/^-2\d dBm$/)
})

test('describes what will be tested', () => {
  expect(describePlan(DEFAULT_PLAN)).toBe('869.525 MHz, SF12, 125 kHz, 14 dBm, 10 pings, about 40 s')
})

test('chart points join tests at about the same distance', () => {
  const run = (id: string, metres: number | null, ping: Row['ping']) => ({ ...row(id, ping), place: { ...place, distance: metres } })
  const points = pointsByDistance(summarize([
    run('1', 500, 'no_link'), run('2', 110, answered), run('3', 100, answered), run('3', 100, { answered: false }),
    run('4', null, answered), // no distance
  ]))
  expect(points).toMatchObject([
    { at: 100, tests: 2, sent: 3, answered: 2, rssiMy: -24.5, rssiRemote: -22.5 },
    { at: 500, tests: 1, answered: 0, rssiMy: null },
  ])
  expect(distanceAxis(points).ticks).toEqual([0, 100, 200, 300, 400, 500])
  expect(rssiTicks(points)).toEqual([-27, -26, -25, -24, -23, -22, -21, -20])
  expect(points[0]).toMatchObject({ snrMy: 9, snrRemote: 12 })
  expect(snrTicks(points)).toEqual([8, 9, 10, 11, 12, 13])
})

test('chart of every ping', () => {
  const run = (id: string, metres: number | null, ping: Row['ping']) => ({ ...row(id, ping), place: { ...place, distance: metres } })
  const points = pointsByPing([
    run('1', null, answered), run('1', null, { answered: false }), run('2', 100, answered), run('3', null, 'no_link'),
  ])
  expect(points).toMatchObject([
    { at: 1, run: '1', answered: 1, rssiMy: -24.5, rssiRemote: -22.5, snrMy: 9, snrRemote: 12, delay: 2752 },
    { at: 2, run: '1', answered: 0, rssiMy: null, delay: null },
    { at: 3, run: '2', title: 'Ping 1, 100 m', answered: 1 },
    { at: 4, run: '3', title: 'No link', answered: 0, rssiMy: null },
  ])
  expect(delayTicks(points, 6)).toEqual([0, 500, 1000, 1500, 2000, 2500, 3000])
  expect(delayTicks(points, 15)).toEqual(Array.from({ length: 16 }, (_, i) => i * 200))
  expect(delayTicks([{ ...points[0], delay: 5493 }], 15).at(-1)).toBe(6000)
  expect(pingAxis(1)).toMatchObject({ from: 0.5, to: 1.5, ticks: [1] })
  expect(pingAxis(10).ticks).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  expect(pingAxis(50).ticks).toEqual([5, 10, 15, 20, 25, 30, 35, 40, 45, 50])
})

test('axis values are round and cover the data', () => {
  expect(axisTicks(0, 1290, 4)).toEqual([0, 500, 1000, 1500])
  expect(axisTicks(-121, -60, 3)).toEqual([-150, -100, -50])
})

test('compares the latest test of each setting', () => {
  const sf7 = { ...BANDS.sub.defaults, sf: 7 }
  const rows = [row('1', answered), row('1', answered), { ...row('2', answered), settings: sf7 }, row('3', { answered: false })]
  const { common, compared } = compareSettings(rows, summarize(rows))
  expect(common).toBe('869.525 MHz, 125 kHz, 14 dBm')
  // sorted by SF, but the colour follows the order of testing
  expect(compared.map((c) => [c.label, c.slot, c.latest.run, c.pings.length])).toEqual([['SF7', 1, '2', 1], ['SF12', 0, '3', 1]])
  expect(compared[1].byDistance).toMatchObject([{ at: 300, tests: 2, sent: 3, answered: 2 }])
})

test('reads the typed frequency', () => {
  expect(parseFrequency('868.1', 'sub')).toBe(868_100_000)
  expect(parseFrequency(' 869,525 ', 'sub')).toBe(869_525_000)
  expect(parseFrequency('868.1234', 'sub')).toBe(868_125_000) // steps of 5 kHz
  expect(parseFrequency('2403', '2g4')).toBe(2_403_000_000)
  for (const wrong of ['', 'abc', '433', '2403']) expect(parseFrequency(wrong, 'sub')).toBeNull()
})

test('results without a frequency belong to the default one', () => {
  const old = { band: 'sub', sf: 12, bw: 125000, power: 14 } as const
  expect(sameSettings(old, BANDS.sub.defaults)).toBe(true)
  expect(sameSettings(old, { ...old, freq: 868.1e6 })).toBe(false)
  const rows = [{ ...row('1', answered), settings: old }, { ...row('2', answered), settings: { ...old, freq: 868.1e6 } }, row('3', answered)]
  expect(compareSettings(rows, summarize(rows)).compared.map((c) => c.label)).toEqual(['868.1 MHz', '869.525 MHz'])
})

test('FLRC has a bit rate and no SNR', () => {
  const flrc = withMode(BANDS.sub.defaults, true)
  expect(flrc).toEqual({ ...BANDS.sub.defaults, sf: FLRC, bw: 260000 })
  expect(describe(flrc)).toBe('869.525 MHz, FLRC, 260 kbps, 14 dBm')
  expect(airtimeMs(flrc)).toBeCloseTo(1.28, 2)
  expect(withBand({ ...flrc, bw: 1300e3 }, '2g4')).toEqual({ ...BANDS['2g4'].defaults, sf: FLRC, bw: 1300e3 })
  expect(withMode(flrc, false)).toEqual(BANDS.sub.defaults)

  expect(parseLine('CFG,sub,flrc,260000,14,2,869525000')).toEqual({ kind: 'settings', settings: flrc })
  const line = parseLine('PING,4,1,13,-22.5,,-20.5,')
  expect(line).toEqual({ kind: 'ping', ping: { answered: true, rttMs: 13, rssiPhone: -22.5, snrPhone: null, rssiBase: -20.5, snrBase: null } })

  const ping = { answered: true, rttMs: 13, rssiPhone: -22.5, snrPhone: null, rssiBase: -20.5, snrBase: null } as const
  const rows = [{ ...row('1', ping), settings: flrc }, row('2', answered)]
  const [lora, fast] = summarize(rows)
  expect(fast).toMatchObject({ rssiPhone: -22.5, snrPhone: null })
  expect(pointsByDistance([fast])[0]).toMatchObject({ rssiMy: -22.5, snrMy: null })
  expect([hasSnr(pointsByDistance([fast])), hasSnr(pointsByDistance([lora]))]).toEqual([false, true])
  expect(compareSettings(rows, [lora, fast]).compared.map((c) => c.label)).toEqual(['FLRC, 260 kbps', 'SF12, 125 kHz'])
  expect(toCsv(rows)).toContain(',sub,869525000,FLRC,,,260000,14,ok,13,-22.5,,-20.5,\r\n')
})
