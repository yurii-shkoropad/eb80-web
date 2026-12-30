import { useEffect, useRef, useState } from 'react'
import { LivePanel } from './components/LivePanel.tsx'
import { PlacePanel } from './components/PlacePanel.tsx'
import { ResultsPanel } from './components/ResultsPanel.tsx'
import { TestPanel } from './components/TestPanel.tsx'
import { usePosition } from './hooks/usePosition.ts'
import { useRangeTest } from './hooks/useRangeTest.ts'
import { useStored } from './hooks/useStored.ts'
import { placeFrom, type Position } from './lib/place.ts'
import type { Row } from './lib/results.ts'
import type { Settings } from './lib/settings.ts'
import { createPort } from './usb/createPort.ts'

const usbProblem = createPort() ? null
  : window.isSecureContext ? 'This browser cannot use USB. Open the page in Chrome.'
  : 'USB only works when the page is opened over https.'

export function App() {
  const [rows, setRows, storageFull] = useStored<Row[]>('range-test-rows', [])
  const [base, setBase] = useStored<Position | null>('range-test-base', null)
  const [distanceByHand, setDistanceByHand] = useState('')
  const [note, setNote] = useState('')
  const [gpsOn, setGpsOn] = useState(false)
  const gps = usePosition(gpsOn)

  // Pings arrive outside of rendering, so they read the newest place from a ref
  const place = placeFrom(base, gps.position, distanceByHand, note)
  const latestPlace = useRef(place)
  useEffect(() => { latestPlace.current = place })

  const test = useRangeTest(() => latestPlace.current, (row) => setRows((old) => [...old, row]))

  function connect() {
    setGpsOn(true)
    void test.connect()
  }

  function setBaseHere() {
    setGpsOn(true)
    if (!gps.position) {
      test.setMessage({ text: 'No GPS position yet. Allow location, wait a moment outdoors, then tap again.', error: true })
      return
    }
    if (base && !confirm('Replace the saved base position with this place?')) return
    setBase(() => gps.position)
    test.setMessage({ text: `Base position saved, accurate to ${Math.round(gps.position.accuracy)} m.` })
  }

  function start(list: Settings[], pings: number) {
    if (place.distance === null &&
        !confirm('The distance is not known yet: set the base position or type a distance. Test anyway?')) return
    void test.start(list, pings)
  }

  function deleteAll() {
    if (confirm(`Delete all ${rows.length} saved pings from this phone? Save the CSV first.`)) setRows(() => [])
  }

  const message = usbProblem ? { text: usbProblem, error: true }
    : storageFull ? { text: 'Phone storage is full. Save the CSV, then delete the results.', error: true }
    : test.message

  return (
    <>
      <header>
        <h1>LoRa range test</h1>
        <button className="primary" disabled={!!usbProblem || test.running || test.connecting}
          onClick={test.connected ? () => void test.disconnect() : connect}>
          {test.connected ? 'Disconnect' : 'Connect board'}
        </button>
      </header>
      <p role="status" className={message.error ? 'message error' : 'message'}>{message.text}</p>

      <LivePanel distance={place.distance} gpsStatus={gps.status} lastAnswer={test.lastAnswer}
        counts={test.counts} settings={test.settings} />
      <PlacePanel base={base} onSetBase={setBaseHere} distanceByHand={distanceByHand}
        onDistanceByHand={setDistanceByHand} note={note} onNote={setNote} />
      <TestPanel connected={test.connected} running={test.running} onStart={start} onStop={test.stop} />
      <ResultsPanel rows={rows} canDelete={!test.running} onDelete={deleteAll} />

      <details>
        <summary>Messages from the board</summary>
        <pre>{test.log.join('\n')}</pre>
      </details>
    </>
  )
}
