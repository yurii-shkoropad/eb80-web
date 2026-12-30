import type { Board } from './board.ts'
import { airtimeMs, describe, sameSettings, type Settings } from './settings.ts'

export interface TestEvents {
  onStatus(text: string): void
  onStart(run: string, settings: Settings): void // following pings belong to this test
  onEnd(): void
  onNoLink(run: string, settings: Settings): void
}

const FIND_BASE_MS = 140_000
const SLOWEST_AIRTIME_MS = 3000
const NO_CONTACT = 'No contact with the remote board, even with SF12. Walk closer and try again.'

/** Tests each of the settings in turn. Aborting the signal stops it with an AbortError. */
export async function runTests(
  board: Board, list: Settings[], pings: number, events: TestEvents, signal: AbortSignal,
) {
  for (const settings of list) {
    signal.throwIfAborted()
    await testSettings(board, settings, pings, events, signal)
  }
  signal.throwIfAborted()
}

async function testSettings(
  board: Board, settings: Settings, pings: number, events: TestEvents, signal: AbortSignal,
) {
  const run = new Date().toISOString()
  events.onStatus(`Changing to ${describe(settings)}…`)
  if (!(await changeSettings(board, settings, events, signal))) {
    events.onNoLink(run, settings)
    if (!(await findBase(board, events, signal))) throw new Error(NO_CONTACT)
    return
  }

  events.onStatus(`Testing ${describe(settings)}…`)
  events.onStart(run, settings)
  try {
    await board.ping(pings, airtimeMs(settings))
  } finally {
    events.onEnd()
  }
}

/** False if these settings do not reach the remote board, although others do. */
async function changeSettings(board: Board, settings: Settings, events: TestEvents, signal: AbortSignal) {
  if (await board.change(settings)) {
    signal.throwIfAborted()
    return true
  }
  // Either these settings do not reach the remote board, or contact was already lost
  if (!(await findBase(board, events, signal))) throw new Error(NO_CONTACT)
  if (board.settings && sameSettings(board.settings, settings)) return true
  events.onStatus(`Trying ${describe(settings)} once more…`)
  const changed = await board.change(settings)
  signal.throwIfAborted()
  return changed
}

/**
 * Waits until the boards hear each other. After losing contact, both go back to
 * SF12 by themselves within about two minutes.
 */
async function findBase(board: Board, events: TestEvents, signal: AbortSignal) {
  const giveUpAt = Date.now() + FIND_BASE_MS
  while (Date.now() < giveUpAt) {
    signal.throwIfAborted()
    if ((await board.ping(2, SLOWEST_AIRTIME_MS)) > 0) return true
    events.onStatus('Lost contact with the remote board. Waiting for both boards to go back to SF12 (up to 2 minutes)…')
    await sleep(8000, signal)
  }
  return false
}

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort)
      resolve()
    }, ms)
    signal.addEventListener('abort', abort, { once: true })
  })
}
