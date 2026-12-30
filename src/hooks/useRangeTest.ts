import { useRef, useState } from 'react'
import { Board } from '../lib/board.ts'
import type { Place } from '../lib/place.ts'
import type { PingReport } from '../lib/protocol.ts'
import { runTests } from '../lib/rangeTest.ts'
import type { Row } from '../lib/results.ts'
import type { Settings } from '../lib/settings.ts'

export interface Message {
  text: string
  error?: boolean
}

export type AnsweredPing = Extract<PingReport, { answered: true }>

const LOG_LINES = 200

/** Connection to the board and the test in progress. */
export function useRangeTest(getPlace: () => Place, addRow: (row: Row) => void) {
  const [message, setMessage] = useState<Message>({ text: 'Plug the board into the phone, then tap Connect.' })
  const [connected, setConnected] = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [running, setRunning] = useState(false)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [lastAnswer, setLastAnswer] = useState<AnsweredPing | null>(null)
  const [counts, setCounts] = useState({ sent: 0, answered: 0 })
  const [log, setLog] = useState<string[]>([])

  const board = useRef<Board | null>(null)
  const stopper = useRef<AbortController | null>(null)
  const recording = useRef<{ run: string; settings: Settings } | null>(null)

  function record(run: string, tested: Settings, ping: Row['ping']) {
    addRow({ time: new Date().toISOString(), run, settings: tested, place: getPlace(), ping })
  }

  function onPing(ping: PingReport) {
    if (ping.answered) setLastAnswer(ping)
    if (!recording.current) return
    setCounts((c) => ({ sent: c.sent + 1, answered: c.answered + (ping.answered ? 1 : 0) }))
    record(recording.current.run, recording.current.settings, ping)
  }

  async function connect() {
    setConnecting(true)
    let opened: Board | null = null
    try {
      opened = await Board.connect({
        onLine: (line) => setLog((lines) => [...lines, line].slice(-LOG_LINES)),
        onSettings: setSettings,
        onPing,
        onWait: (s) => setMessage({ text: `The hourly sending limit on 869 MHz is used up. Continues in ${s} s.` }),
        onClose: (error) => {
          board.current = null
          setConnected(false)
          setMessage(error
            ? { text: 'The board was disconnected. Plug it in and tap Connect.', error: true }
            : { text: 'Disconnected.' })
        },
      })
      await opened.checkProgram()
      board.current = opened
      setConnected(true)
      setMessage({ text: 'Connected.' })
    } catch (error) {
      await opened?.close()
      if (error instanceof DOMException && error.name === 'NotFoundError') {
        setMessage({ text: 'No board was chosen.' })
      } else if (opened) {
        setMessage({ text: 'Connected, but the board does not run the range test program.', error: true })
      } else {
        setMessage({ text: `Could not connect: ${(error as Error).message}`, error: true })
      }
    } finally {
      setConnecting(false)
    }
  }

  async function start(list: Settings[], pings: number) {
    if (!board.current) return
    const controller = new AbortController()
    stopper.current = controller
    setRunning(true)
    const screenLock = await navigator.wakeLock?.request('screen').catch(() => null) // keep the screen on
    try {
      await runTests(board.current, list, pings, {
        onStatus: (text) => setMessage({ text }),
        onStart: (run, tested) => {
          setCounts({ sent: 0, answered: 0 })
          recording.current = { run, settings: tested }
        },
        onEnd: () => { recording.current = null },
        onNoLink: (run, tested) => record(run, tested, 'no_link'),
      }, controller.signal)
      setMessage({ text: 'Finished. Results are saved on this phone.' })
      navigator.vibrate?.(300)
    } catch (error) {
      if (controller.signal.aborted) setMessage({ text: 'Stopped.' })
      else setMessage({ text: (error as Error).message, error: true })
      navigator.vibrate?.([200, 100, 200])
    } finally {
      setRunning(false)
      void screenLock?.release()
    }
  }

  function stop() {
    setMessage({ text: 'Stopping…' })
    stopper.current?.abort()
    void board.current?.stop().catch(() => {})
  }

  return {
    message, setMessage, connected, connecting, running, settings, lastAnswer, counts, log,
    connect, disconnect: () => board.current?.close(), start, stop,
  }
}
