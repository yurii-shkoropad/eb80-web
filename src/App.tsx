import { useEffect, useMemo, useRef, useState } from 'react'
import { LiveStats } from './components/LiveStats.tsx'
import { MapView } from './components/MapView.tsx'
import { PlaceSection } from './components/PlaceSection.tsx'
import { ResultsSection } from './components/ResultsSection.tsx'
import { Section } from './components/Section.tsx'
import { TestSection } from './components/TestSection.tsx'
import { useMediaQuery } from './hooks/useMediaQuery.ts'
import { usePanelPadding } from './hooks/usePanelPadding.ts'
import { usePosition } from './hooks/usePosition.ts'
import { useRangeTest } from './hooks/useRangeTest.ts'
import { useStored } from './hooks/useStored.ts'
import { placeFrom, type Base } from './lib/place.ts'
import { summarize, type Row } from './lib/results.ts'
import { DEFAULT_PLAN, describe, plannedSettings, type TestPlan } from './lib/settings.ts'
import { groupStops, testedSettings } from './lib/stops.ts'
import { createPort } from './usb/createPort.ts'

const usbProblem = createPort() ? null
  : window.isSecureContext ? 'This browser cannot use USB. Open the page in Chrome.'
  : 'USB only works when the page is opened over https.'

export function App() {
  const [rows, setRows, storageFull] = useStored<Row[]>('range-test-rows', [])
  const [base, setBase] = useStored<Base | null>('range-test-base', null)
  const [plan, setPlan] = useStored<TestPlan>('range-test-plan', DEFAULT_PLAN)
  const [distanceByHand, setDistanceByHand] = useState('')
  const [note, setNote] = useState('')
  const [filter, setFilter] = useState('')
  const [choosingBase, setChoosingBase] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const [gpsOn, setGpsOn] = useState(false)
  const gps = usePosition(gpsOn)
  useEffect(() => { // no need to ask again if location was allowed before
    navigator.permissions?.query({ name: 'geolocation' })
      .then(({ state }) => { if (state === 'granted') setGpsOn(true) })
      .catch(() => {})
  }, [])

  // Pings arrive outside of rendering, so they read the newest place from a ref
  const place = placeFrom(base, gps.position, distanceByHand, note)
  const latestPlace = useRef(place)
  useEffect(() => { latestPlace.current = place })

  const test = useRangeTest(() => latestPlace.current, (row) => setRows((old) => [...old, row]))

  const summaries = useMemo(() => summarize(rows), [rows])
  const shown = useMemo(() => summaries.filter((s) => !filter || describe(s.settings) === filter), [summaries, filter])
  const stops = useMemo(() => groupStops(shown), [shown])
  const selected = stops.find((s) => s.id === selectedId) ?? null

  const wide = useMediaQuery('(min-width: 720px)')
  const [open, setOpen] = useState(wide)
  const panel = useRef<HTMLElement>(null)
  const padding = usePanelPadding(panel, wide)

  function connect() {
    setGpsOn(true)
    void test.connect()
  }

  function setBaseHere() {
    setGpsOn(true)
    if (!gps.position) {
      test.setMessage({ text: 'No GPS position yet. Allow location, wait a moment outdoors, then try again.', error: true })
      return
    }
    setChoosingBase(false)
    if (base && !confirm('Replace the saved base position with this place?')) return
    setBase(() => gps.position)
    test.setMessage({ text: `Base position saved, accurate to ${Math.round(gps.position.accuracy)} m.` })
  }

  function startChoosingBase() {
    setSelectedId(null)
    setChoosingBase(true)
    if (!wide) setOpen(false) // the panel would cover the map
  }

  function chooseBase(lat: number, lon: number) {
    setChoosingBase(false)
    setBase(() => ({ lat, lon, accuracy: 0, at: Date.now(), onMap: true }))
    test.setMessage({ text: 'Base position saved.' })
  }

  function start() {
    if (place.distance === null &&
        !confirm('The distance is not known yet: set the base position or type a distance. Test anyway?')) return
    void test.start(plannedSettings(plan), plan.pings)
  }

  function deleteAll() {
    if (!confirm(`Delete all ${rows.length} saved pings from this device? Save the CSV first.`)) return
    setRows(() => [])
    setFilter('')
  }

  function selectRun(run: string) {
    setSelectedId(stops.find((s) => s.runs.some((r) => r.run === run))?.id ?? null)
    if (!wide) setOpen(false) // the panel would cover the map
  }

  const message = usbProblem ? { text: usbProblem, error: true }
    : storageFull ? { text: 'Storage is full. Save the CSV, then delete the results.', error: true }
    : test.message

  return (
    <>
      <MapView base={base} here={gps.position} stops={stops} singleSettings={filter !== ''} selected={selected}
        onSelect={setSelectedId} onLocate={() => setGpsOn(true)}
        choosingBase={choosingBase} onChooseBase={chooseBase} onCancelChoosing={() => setChoosingBase(false)} padding={padding} />

      <main ref={panel} className={open ? 'panel open' : 'panel'}>
        <header>
          <h1>LoRa range test</h1>
          {test.connected && !test.running && (
            <button className="btn small" onClick={() => void test.disconnect()}>Disconnect</button>
          )}
          <button className="btn small toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Less' : 'More'}
          </button>
        </header>
        <p role="status" className={message.error ? 'message error' : 'message'}>{message.text}</p>
        <LiveStats distance={place.distance} gpsStatus={gps.status} lastAnswer={test.lastAnswer} counts={test.counts} />

        {!base && (
          <div className="row">
            <button className="btn" onClick={setBaseHere}>Base is here</button>
            <button className="btn" onClick={startChoosingBase}>Choose on map</button>
          </div>
        )}
        <div className="row">
          {test.running ? (
            <button className="btn stop-test" onClick={test.stop}>Stop</button>
          ) : test.connected ? (
            <button className="btn primary" disabled={!plannedSettings(plan).length} onClick={start}>Start test</button>
          ) : (
            <button className="btn primary" disabled={!!usbProblem || test.connecting} onClick={connect}>Connect board</button>
          )}
        </div>

        {open && (
          <>
            {!base && <p className="hint">Stand next to the base and tap “Base is here” before you walk away, or choose its place on the map.</p>}
            <TestSection plan={plan} disabled={test.running} onChange={(change) => setPlan((old) => ({ ...old, ...change }))} />
            <PlaceSection base={base} onSetBase={setBaseHere} onChooseBase={startChoosingBase} distanceByHand={distanceByHand}
              onDistanceByHand={setDistanceByHand} note={note} onNote={setNote} />
            <ResultsSection rows={rows} summaries={shown} settings={testedSettings(summaries)} filter={filter}
              onFilter={setFilter} onSelect={selectRun} canDelete={!test.running} onDelete={deleteAll} />
            <Section title="Board" summary={test.settings ? describe(test.settings) : 'Not connected'}>
              <pre>{test.log.join('\n') || 'Messages from the board appear here.'}</pre>
            </Section>
          </>
        )}
      </main>
    </>
  )
}
