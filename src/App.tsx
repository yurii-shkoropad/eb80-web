import { useEffect, useMemo, useRef, useState } from 'react'
import { LiveStats } from './components/LiveStats.tsx'
import { MapView, type Choosing } from './components/MapView.tsx'
import { PositionsSection } from './components/PositionsSection.tsx'
import { ResultsSection } from './components/ResultsSection.tsx'
import { Section } from './components/Section.tsx'
import { TestSection } from './components/TestSection.tsx'
import { useMediaQuery } from './hooks/useMediaQuery.ts'
import { usePanelPadding } from './hooks/usePanelPadding.ts'
import { usePosition } from './hooks/usePosition.ts'
import { useRangeTest } from './hooks/useRangeTest.ts'
import { useStored } from './hooks/useStored.ts'
import { describePosition, placeFrom, type Position } from './lib/place.ts'
import { summarize, type Row } from './lib/results.ts'
import { DEFAULT_PLAN, describe, plannedSettings, type TestPlan } from './lib/settings.ts'
import { groupStops, testedSettings } from './lib/stops.ts'
import { createPort } from './usb/createPort.ts'

const usbProblem = createPort() ? null
  : window.isSecureContext ? 'This browser cannot use USB. Open the page in Chrome.'
  : 'USB only works when the page is opened over https.'

export function App() {
  const [rows, setRows, storageFull] = useStored<Row[]>('range-test-rows', [])
  const [base, setBase] = useStored<Position | null>('range-test-base', null)
  const [plan, setPlan] = useStored<TestPlan>('range-test-plan', DEFAULT_PLAN)
  const [distanceByHand, setDistanceByHand] = useState('')
  const [note, setNote] = useState('')
  const [filter, setFilter] = useState('')
  const [choosing, setChoosing] = useState<Choosing | null>(null)
  // Not stored: after a reload GPS is used again, so an old place cannot stay by accident
  const [meOnMap, setMeOnMap] = useState<Position | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const [gpsOn, setGpsOn] = useState(false)
  const gps = usePosition(gpsOn)
  useEffect(() => { // no need to ask again if location was allowed before
    navigator.permissions?.query({ name: 'geolocation' })
      .then(({ state }) => { if (state === 'granted') setGpsOn(true) })
      .catch(() => {})
  }, [])

  const me = meOnMap ?? gps.position

  // Pings arrive outside of rendering, so they read the newest place from a ref
  const place = placeFrom(base, me, distanceByHand, note)
  const latestPlace = useRef(place)
  useEffect(() => { latestPlace.current = place })

  const test = useRangeTest(() => latestPlace.current, (row) => setRows((old) => [...old, row]))

  const summaries = useMemo(() => summarize(rows), [rows])
  const shown = useMemo(() => summaries.filter((s) => !filter || describe(s.settings) === filter), [summaries, filter])
  const stops = useMemo(() => groupStops(shown), [shown])
  const selected = stops.find((s) => s.id === selectedId) ?? null

  const wide = useMediaQuery('(min-width: 720px)')
  const [open, setOpen] = useState(wide)
  const [panel, setPanel] = useState<HTMLElement | null>(null)
  const padding = usePanelPadding(panel, wide)

  function connect() {
    setGpsOn(true)
    void test.connect()
  }

  function closeOnPhone() { // there the sidebar covers the map
    if (!wide) setOpen(false)
  }

  function setBaseHere() {
    setGpsOn(true)
    closeOnPhone()
    if (!me) {
      test.setMessage({ text: 'Your position is not known yet. Allow location and wait a moment, or choose the base on the map.', error: true })
      return
    }
    if (base && !confirm('Replace the saved base position with this place?')) return
    setBase(() => ({ ...me, at: Date.now() }))
    test.setMessage({ text: `Base position saved (${describePosition(me)}).` })
  }

  function startChoosing(what: Choosing) {
    setSelectedId(null)
    setChoosing(what)
    closeOnPhone()
  }

  function choose(lat: number, lon: number) {
    const position = { lat, lon, accuracy: 0, at: Date.now(), onMap: true }
    if (choosing === 'base') setBase(() => position)
    else setMeOnMap(position)
    test.setMessage({ text: choosing === 'base' ? 'Base position saved.' : 'Your position is set. Set it again when you move.' })
    setChoosing(null)
  }

  function backToGps() {
    setMeOnMap(null)
    setGpsOn(true)
  }

  function start() {
    if (place.distance === null &&
        !confirm('The distance is not known yet. You can set the positions in the menu. Test anyway?')) return
    void test.start(plannedSettings(plan), plan.pings)
  }

  function deleteAll() {
    if (!confirm(`Delete all ${rows.length} saved pings from this device? Save the CSV first.`)) return
    setRows(() => [])
    setFilter('')
  }

  function selectRun(run: string) {
    setSelectedId(stops.find((s) => s.runs.some((r) => r.run === run))?.id ?? null)
    closeOnPhone()
  }

  const message = usbProblem ? { text: usbProblem, error: true }
    : storageFull ? { text: 'Storage is full. Save the CSV, then delete the results.', error: true }
    : test.message

  const controls = (
    <>
      <p role="status" className={message.error ? 'message error' : 'message'}>{message.text}</p>
      <LiveStats distance={place.distance} positionStatus={me ? describePosition(me) : gps.status}
        lastAnswer={test.lastAnswer} counts={test.counts} />
      {test.running ? (
        <button className="btn stop-test" onClick={test.stop}>Stop</button>
      ) : test.connected ? (
        <button className="btn primary" disabled={!plannedSettings(plan).length} onClick={start}>Start test</button>
      ) : (
        <button className="btn primary" disabled={!!usbProblem || test.connecting} onClick={connect}>Connect board</button>
      )}
    </>
  )

  // Wide screens: everything is in the sidebar, or in a small card when it is closed.
  // Phones: the controls stay at the bottom and the sidebar opens over the map.
  const docked = wide && open
  return (
    <>
      <MapView base={base} here={me} stops={stops} singleSettings={filter !== ''} selected={selected}
        onSelect={setSelectedId} onLocate={() => setGpsOn(true)}
        choosing={choosing} onChoose={choose} onCancelChoosing={() => setChoosing(null)} padding={padding} />

      {!docked && (
        <main ref={setPanel} className="bar">
          <header>
            <h1>LoRa range test</h1>
            <button className="btn small" aria-expanded={open} onClick={() => setOpen(true)}>Menu</button>
          </header>
          {controls}
        </main>
      )}

      {open && !wide && <div className="backdrop" onClick={() => setOpen(false)} />}
      {open && (
        <aside ref={docked ? setPanel : undefined} className="sidebar" aria-label="Menu"
          onKeyDown={(e) => { if (e.key === 'Escape') closeOnPhone() }}>
          <header>
            <h1>{wide ? 'LoRa range test' : 'Menu'}</h1>
            <button className="btn small" autoFocus={!wide} onClick={() => setOpen(false)}>{wide ? 'Hide' : 'Close'}</button>
          </header>
          {docked && controls}
          <TestSection plan={plan} disabled={test.running} onChange={(change) => setPlan((old) => ({ ...old, ...change }))} />
          <ResultsSection rows={rows} summaries={shown} settings={testedSettings(summaries)} filter={filter}
            onFilter={setFilter} onSelect={selectRun} canDelete={!test.running} onDelete={deleteAll} />
          <PositionsSection base={base} me={me} gpsStatus={gps.status} onBaseIsHere={setBaseHere} onChoose={startChoosing}
            onUseGps={backToGps} distanceByHand={distanceByHand} onDistanceByHand={setDistanceByHand}
            note={note} onNote={setNote} />
          <Section title="Board" summary={test.connected && test.settings ? describe(test.settings) : 'Not connected'}>
            {test.connected && (
              <button className="btn" disabled={test.running} onClick={() => void test.disconnect()}>Disconnect</button>
            )}
            <pre>{test.log.join('\n') || 'Messages from the board appear here.'}</pre>
          </Section>
        </aside>
      )}
    </>
  )
}
