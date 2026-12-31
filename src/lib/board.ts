import { createPort } from '../usb/createPort.ts'
import type { Port } from '../usb/port.ts'
import { parseLine, type PingReport } from './protocol.ts'
import { BANDS, frequencyOf, isFlrc, type Settings } from './settings.ts'

export interface BoardEvents {
  onLine(line: string): void
  onSettings(settings: Settings): void
  onPing(ping: PingReport): void
  onWait(seconds: number): void // only older firmware: its hourly sending limit is used up
  onClose(error?: unknown): void
}

interface Waiter {
  prefix: string
  resolve(line: string): void
  reject(error: Error): void
  quietSeconds: number
  timer?: ReturnType<typeof setTimeout>
}

/** The board running the range test program. Text commands go out, lines come back. */
export class Board {
  settings: Settings | null = null
  private version = 1
  private readonly port: Port
  private readonly events: BoardEvents
  private waiters: Waiter[] = []
  private open = true

  private constructor(port: Port, events: BoardEvents) {
    this.port = port
    this.events = events
  }

  /** Must be called from a tap, the browser then asks which device to use. */
  static async connect(events: BoardEvents) {
    const port = createPort()
    if (!port) throw new Error('This browser cannot use USB')
    try {
      await port.open()
    } catch (error) {
      await port.close().catch(() => {})
      throw error
    }
    const board = new Board(port, events)
    void board.readLines()
    return board
  }

  async close(error?: unknown) {
    if (!this.open) return
    this.open = false
    for (const waiter of this.waiters) {
      clearTimeout(waiter.timer)
      waiter.reject(new Error('The board was disconnected.'))
    }
    this.waiters = []
    await this.port.close().catch(() => {})
    this.events.onClose(error)
  }

  /** Throws if the board runs another program. */
  async checkProgram() {
    this.version = Number((await this.ask('info', 'RANGE,', 3)).split(',')[1])
  }

  /** Changes the settings of both boards. False if the remote one did not follow. */
  async change(settings: Settings) {
    const { band, sf, bw, power } = settings
    const freq = frequencyOf(settings)
    const other = freq !== BANDS[band].defaults.freq
    if (other && this.version < 2) {
      throw new Error('To change the frequency, both boards need the new firmware.')
    }
    if (isFlrc(settings) && this.version < 3) {
      throw new Error('To use FLRC, both boards need the new firmware.')
    }
    return (await this.ask(`set ${band} ${isFlrc(settings) ? 'flrc' : sf} ${bw} ${power}${other ? ` ${freq}` : ''}`, 'SET,', 60)) === 'SET,ok'
  }

  /** Sends pings, each one is reported to onPing. Returns how many were answered. */
  async ping(count: number, airtimeMs: number) {
    const done = await this.ask(`ping ${count}`, 'DONE,', (2 * airtimeMs) / 1000 + 5)
    return Number(done.split(',')[2])
  }

  /** Ends ping() early, after the ping that is on its way. */
  stop() {
    return this.send('stop')
  }

  private send(command: string) {
    // Starts with a line break too, to end anything half-sent before
    return this.port.write(new TextEncoder().encode(`\n${command}\n`))
  }

  /** Fails if nothing at all arrives from the board for quietSeconds. */
  private async ask(command: string, prefix: string, quietSeconds: number) {
    const answer = new Promise<string>((resolve, reject) => {
      const waiter: Waiter = { prefix, resolve, reject, quietSeconds }
      this.waiters.push(waiter)
      this.restartTimer(waiter)
    })
    answer.catch(() => {}) // handled below, this avoids a warning if send() fails first
    await this.send(command)
    return answer
  }

  private restartTimer(waiter: Waiter, extraSeconds = 0) {
    clearTimeout(waiter.timer)
    waiter.timer = setTimeout(() => {
      this.waiters = this.waiters.filter((w) => w !== waiter)
      waiter.reject(new Error('The board stopped answering. Check the cable and try again.'))
    }, (waiter.quietSeconds + extraSeconds) * 1000)
  }

  private async readLines() {
    const decoder = new TextDecoder()
    let text = ''
    try {
      while (this.open) {
        text += decoder.decode(await this.port.read(), { stream: true })
        const lines = text.split('\n')
        text = lines.pop() ?? ''
        for (const line of lines) if (line.trim()) this.handleLine(line.trim())
      }
    } catch (error) {
      await this.close(error)
    }
  }

  private handleLine(line: string) {
    this.events.onLine(line)
    const report = parseLine(line)
    if (report?.kind === 'settings') {
      this.settings = report.settings
      this.events.onSettings(report.settings)
    } else if (report?.kind === 'ping') {
      this.events.onPing(report.ping)
    } else if (report?.kind === 'wait') {
      this.events.onWait(report.seconds)
    }

    const failed = line.startsWith('ERROR')
    const done = this.waiters.filter((w) => failed || line.startsWith(w.prefix))
    this.waiters = this.waiters.filter((w) => !done.includes(w))
    const pause = report?.kind === 'wait' ? report.seconds : 0
    for (const waiter of this.waiters) this.restartTimer(waiter, pause)
    for (const waiter of done) {
      clearTimeout(waiter.timer)
      if (failed) waiter.reject(new Error(`Board: ${line}`))
      else waiter.resolve(line)
    }
  }
}
