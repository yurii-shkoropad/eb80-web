import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Port } from '../usb/port.ts'
import { Board } from './board.ts'
import { BANDS, withMode } from './settings.ts'

let receive: (text: string) => void
let written = ''
vi.mock('../usb/createPort.ts', () => ({
  createPort: (): Port => {
    const queue: string[] = []
    let wake = () => {}
    receive = (text) => { queue.push(text); wake() }
    return {
      open: async () => {},
      write: async (data) => { written += new TextDecoder().decode(data) },
      close: async () => {},
      read: async () => {
        while (!queue.length) await new Promise<void>((resolve) => { wake = resolve })
        return new TextEncoder().encode(queue.shift()!)
      },
    }
  },
}))

const events = { onLine() {}, onSettings() {}, onPing: vi.fn(), onWait() {}, onClose() {} }
beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

test('ping ends normally, lines may arrive in pieces', async () => {
  const board = await Board.connect(events)
  const result = board.ping(2, 1000)
  for (const piece of ['PING,1,1,118,-22.5,15.0,-2', '0.5,15.5\r\nPING,2,0\r', '\nDONE,2,1\r\n']) {
    receive(piece)
    await vi.advanceTimersByTimeAsync(10)
  }
  expect(await result).toBe(1)
  expect(events.onPing).toHaveBeenCalledTimes(2)
})

test('ping fails soon after the board goes quiet', async () => {
  const board = await Board.connect(events)
  const result = board.ping(5, 1000).catch((e: Error) => e.message)
  await vi.advanceTimersByTimeAsync(6000)
  receive('PING,1,0\r\n') // restarts the 7 second limit
  await vi.advanceTimersByTimeAsync(6000)
  expect(vi.getTimerCount()).toBe(1)
  await vi.advanceTimersByTimeAsync(1100)
  expect(await result).toMatch(/stopped answering/)
})

test('waits longer while the hourly sending limit is used up', async () => {
  const board = await Board.connect(events)
  const result = board.ping(1, 1000)
  receive('WAIT,100\r\n')
  await vi.advanceTimersByTimeAsync(100_000)
  receive('DONE,1,1\r\n')
  await vi.advanceTimersByTimeAsync(10)
  expect(await result).toBe(1)
})

test('sends the frequency only to boards that know it', async () => {
  const board = await Board.connect(events)
  const other = { ...BANDS.sub.defaults, freq: 868.1e6 }
  await expect(board.change(other)).rejects.toThrow(/new firmware/)
  const checked = board.checkProgram()
  receive('RANGE,2\r\n')
  await vi.advanceTimersByTimeAsync(10)
  await checked
  const changed = board.change(other)
  receive('SET,ok\r\n')
  await vi.advanceTimersByTimeAsync(10)
  expect(await changed).toBe(true)
  expect(written).toContain('\nset sub 12 125000 14 868100000\n')
})

test('uses FLRC only with boards that have it', async () => {
  const board = await Board.connect(events)
  const flrc = withMode(BANDS['2g4'].defaults, true)
  await expect(board.change(flrc)).rejects.toThrow(/new firmware/)
  const checked = board.checkProgram()
  receive('RANGE,3\r\n')
  await vi.advanceTimersByTimeAsync(10)
  await checked
  const changed = board.change(flrc)
  receive('SET,ok\r\n')
  await vi.advanceTimersByTimeAsync(10)
  expect(await changed).toBe(true)
  expect(written).toContain('\nset 2g4 flrc 260000 10\n')
})
