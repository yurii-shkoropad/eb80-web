import { useEffect, useMemo, useRef, useState } from 'react'
import { LiveStats } from './components/LiveStats.tsx'
import { MapView, type BoardName } from './components/MapView.tsx'
import { PositionsSection } from './components/PositionsSection.tsx'
import { Results } from './components/Results.tsx'
import { Section } from './components/Section.tsx'
import { SettingsSection } from './components/SettingsSection.tsx'
import { SidePanel } from './components/SidePanel.tsx'
import { useConfirm } from './hooks/useConfirm.tsx'
import { useMediaQuery } from './hooks/useMediaQuery.ts'
import { usePosition } from './hooks/usePosition.ts'
import { useRangeTest } from './hooks/useRangeTest.ts'
import { useSize } from './hooks/useSize.ts'
import { useStored } from './hooks/useStored.ts'
import { useTheme } from './hooks/useTheme.ts'
import { describePosition, placeFrom, type Position } from './lib/place.ts'
import { summarize, type Row, type Summary } from './lib/results.ts'
import { DEFAULT_PLAN, describe, type TestPlan } from './lib/settings.ts'
import { groupStops } from './lib/stops.ts'
import { createPort } from './usb/createPort.ts'

const usbProblem = createPort() ? null
  : window.isSecureContext ? 'This browser cannot use USB. Open the page in Chrome.'
  : 'USB only works when the page is opened over https.'

// As in style.css
const MENU_WIDTH = 320
const RESULTS_WIDTH = 360

export function App() {
  const [rows, setRows, storageFull] = useStored<Row[]>('range-test-rows', [])
  const [remote, setRemote] = useStored<Position | null>('range-test-base', null)
  const [plan, setPlan] = useStored<TestPlan>('range-test-plan-2', DEFAULT_PLAN)
  const [theme, setTheme] = useTheme()
  const [note, setNote] = useState('')
  const [filter, setFilter] = useState('')
  const [choosing, setChoosing] = useState<BoardName | null>(null)
  // Not stored: after a reload GPS is used again, so an old place cannot stay by accident
  const [myOnMap, setMyOnMap] = useState<Position | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const { ask, dialog } = useConfirm()

  const [gpsOn, setGpsOn] = useState(false)
  const gps = usePosition(gpsOn)
  useEffect(() => { // no need to ask again if location was allowed before
    navigator.permissions?.query({ name: 'geolocation' })
      .then(({ state }) => { if (state === 'granted') setGpsOn(true) })
      .catch(() => {})
  }, [])

  const my = myOnMap ?? gps.position

  // Pings arrive outside of rendering, so they read the newest place from a ref
  const place = placeFrom(my, remote, note)
  const latestPlace = useRef(place)
  useEffect(() => { latestPlace.current = place })

  const test = useRangeTest(() => latestPlace.current, (row) => setRows((old) => [...old, row]))

  const summaries = useMemo(() => summarize(rows), [rows])
  const shown = useMemo(() => summaries.filter((s) => !filter || describe(s.settings) === filter), [summaries, filter])
  const stops = useMemo(() => groupStops(shown), [shown])
  const selected = stops.find((s) => s.runs.some((r) => r.run === selectedId)) ?? null

  const wide = useMediaQuery('(min-width: 720px)')
  const roomy = useMediaQuery('(min-width: 1100px)') // enough for both panels and the map
  const [menuOpen, setMenuOpen] = useState(wide)
  const [resultsOpen, setResultsOpen] = useState(roomy && rows.length > 0)
  const [bar, setBar] = useState<HTMLElement | null>(null)
  const { height: bottom } = useSize(bar)
  const left = wide && menuOpen ? MENU_WIDTH : 0
  const right = wide && resultsOpen ? RESULTS_WIDTH : 0
  const padding = useMemo(() => ({ left, right, bottom }), [left, right, bottom])

  function toggleMenu(open: boolean) {
    setMenuOpen(open)
    if (open && !roomy) setResultsOpen(false)
  }

  function toggleResults(open: boolean) {
    setResultsOpen(open)
    if (open && !roomy) setMenuOpen(false)
  }

  function connect() {
    setGpsOn(true)
    void test.connect()
  }

  function closeOnPhone() { // there the panels cover the map
    if (wide) return
    setMenuOpen(false)
    setResultsOpen(false)
  }

  async function setRemoteFromGps() {
    setGpsOn(true)
    closeOnPhone()
    const { position } = gps
    if (!position) {
      test.setMessage({ text: 'No GPS position yet. Allow location and wait a moment, or choose the place on the map.', error: true })
      return
    }
    if (remote && !await ask({
      title: 'Move the remote board?',
      text: 'Its saved place will be replaced with your GPS position.',
      action: 'Move',
    })) return
    setRemote(() => ({ ...position, at: Date.now() }))
    test.setMessage({ text: `Remote board is set (${describePosition(position)}).` })
  }

  function startChoosing(board: BoardName) {
    setSelectedId(null)
    setChoosing(board)
    closeOnPhone()
  }

  function placeBoard(board: BoardName, lat: number, lon: number) {
    const position = { lat, lon, accuracy: 0, at: Date.now(), onMap: true }
    if (board === 'my') setMyOnMap(position)
    else setRemote(() => position)
    test.setMessage({ text: board === 'my' ? 'My board is set by hand and does not follow GPS now.' : 'Remote board is set.' })
    setChoosing(null)
  }

  function followGps() {
    setGpsOn(true)
    if (!myOnMap) return
    setMyOnMap(null)
    test.setMessage({ text: 'My board follows GPS again.' })
  }

  function locate() { // without GPS, a position set by hand is better than none
    if (gps.position) followGps()
    else setGpsOn(true)
  }

  async function start() {
    if (place.distance === null && !await ask({
      title: 'Test without a distance?',
      text: 'The results will not show how far apart the boards were. You can set their places in Menu → Positions.',
      action: 'Test anyway',
    })) return
    void test.start(plan.settings, plan.pings)
  }

  async function deleteAll() {
    if (!await ask({
      title: 'Delete all results?',
      text: `${rows.length} saved pings will be deleted from this device. This cannot be undone, so save the CSV first if you need them.`,
      action: 'Delete all',
      danger: true,
    })) return
    setRows(() => [])
    setFilter('')
  }

  async function deleteRuns(runs: Summary[]) {
    const one = runs.length === 1
    if (!await ask({
      title: one ? 'Delete this test?' : `Delete ${runs.length} tests?`,
      text: `${one ? describe(runs[0].settings) : 'All tests shown at this place'} will be deleted from this device. This cannot be undone.`,
      action: 'Delete',
      danger: true,
    })) return
    const deleted = new Set(runs.map((r) => r.run))
    const left = summaries.filter((s) => !deleted.has(s.run))
    setRows((old) => old.filter((row) => !deleted.has(row.run)))
    setSelectedId(selected?.runs.find((r) => !deleted.has(r.run))?.run ?? null) // keep the others here open
    if (!left.some((s) => describe(s.settings) === filter)) setFilter('')
  }

  function selectRun(run: string) {
    setSelectedId(run)
    closeOnPhone()
  }

  const message = usbProblem ? { text: usbProblem, error: true }
    : storageFull ? { text: 'Storage is full. Save the CSV, then delete the results.', error: true }
    : test.message

  const status = <p role="status" className={message.error ? 'message error' : 'message'}>{message.text}</p>
  const controls = (
    <>
      <LiveStats distance={place.distance} positionStatus={my ? describePosition(my) : gps.status}
        lastAnswer={test.lastAnswer} counts={test.counts} />
      {test.running ? (
        <>
          <div className="progress">
            <progress aria-label="Pings done" value={test.counts.sent} max={plan.pings} />
            <span>{test.counts.sent}/{plan.pings}</span>
          </div>
          <button className="btn stop-test" onClick={test.stop}>Stop</button>
        </>
      ) : test.connected ? (
        <button className="btn primary" onClick={() => void start()}>Start test</button>
      ) : (
        <button className="btn primary" disabled={!!usbProblem || test.connecting} onClick={connect}>Connect board</button>
      )}
    </>
  )

  // Wide screens have the controls in the menu. Phones keep them at the bottom,
  // and the panels open over the map.
  return (
    <>
      <MapView dark={theme === 'dark'} my={my} remote={remote} stops={stops} singleSettings={filter !== ''} selected={selected}
        onSelect={setSelectedId} canDelete={!test.running} onDelete={(runs) => void deleteRuns(runs)} onLocate={locate}
        choosing={choosing} onPlace={placeBoard} onCancelChoosing={() => setChoosing(null)} padding={padding} />

      {!wide && (
        <main ref={setBar} className="bar">
          {status}
          {controls}
        </main>
      )}

      <SidePanel side="left" name="Menu" open={menuOpen} onToggle={toggleMenu}>
        <h1>LoRa range test</h1>
        {wide && <>{status}{controls}</>}
        <SettingsSection plan={plan} disabled={test.running} onChange={(changed) => setPlan(() => changed)}
          theme={theme} onTheme={setTheme} />
        <PositionsSection my={my} remote={remote} gpsStatus={gps.status} onChoose={startChoosing}
          onFollowGps={followGps} onSetFromGps={() => void setRemoteFromGps()}
          note={note} onNote={setNote} />
        <Section title="Connection" summary={test.connected && test.settings ? describe(test.settings) : 'Not connected'}>
          {test.connected && (
            <button className="btn" disabled={test.running} onClick={() => void test.disconnect()}>Disconnect</button>
          )}
          <pre>{test.log.join('\n') || 'Messages from the board appear here.'}</pre>
        </Section>
      </SidePanel>

      <SidePanel side="right" name="Results" open={resultsOpen} onToggle={toggleResults}>
        <Results rows={rows} summaries={summaries} filter={filter} onFilter={setFilter} onSelect={selectRun}
          canDelete={!test.running} onDelete={() => void deleteAll()} />
      </SidePanel>
      {dialog}
    </>
  )
}
