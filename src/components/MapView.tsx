import * as maplibre from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef, useState } from 'react'
import { Layer, Map, Marker, NavigationControl, Popup, Source, type MapRef, type MarkerDragEvent } from 'react-map-gl/maplibre'
import { formatDistance, type Position } from '../lib/place.ts'
import type { Summary } from '../lib/results.ts'
import { qualityOf, stopLabel, type Stop } from '../lib/stops.ts'
import { BoardPin } from './BoardPin.tsx'
import { MapButtons } from './MapButtons.tsx'
import { RunDetails } from './RunDetails.tsx'

maplibre.setWorkerUrl(workerUrl)

const LVIV = { longitude: 24.03, latitude: 49.84, zoom: 12 }
const TILT = 50
const CLOSE_ZOOM = 16
const BELOW_NAMES = 'highway_name_other' // layer of the dark style, buildings go below it

/** Icons of parking places, shops, stops and so on only distract here. */
function hidePlaces({ target: map }: { target: maplibre.Map }) {
  for (const layer of map.getStyle().layers) {
    if ('source-layer' in layer && layer['source-layer'] === 'poi' && layer.layout?.visibility !== 'none') {
      map.setLayoutProperty(layer.id, 'visibility', 'none')
    }
  }
}

/** My board is connected to this device, the remote one is the other. */
export type BoardName = 'my' | 'remote'

/** How much of the map is covered, so it can centre on the visible part. */
export interface MapPadding {
  left: number
  right: number
  bottom: number
}

interface Props {
  dark: boolean
  my: Position | null
  remote: Position | null
  stops: Stop[]
  singleSettings: boolean // all stops show the same settings
  selected: Stop | null
  onSelect(id: string | null): void
  canDelete: boolean
  onDelete(runs: Summary[]): void
  onLocate(): void
  choosing: BoardName | null // the next tap on the map sets the position of this board
  onPlace(board: BoardName, lat: number, lon: number): void
  onCancelChoosing(): void
  padding: MapPadding
}

export function MapView({
  dark, my, remote, stops, singleSettings, selected, onSelect, canDelete, onDelete, onLocate, choosing, onPlace, onCancelChoosing, padding,
}: Props) {
  const map = useRef<MapRef>(null)
  const [loaded, setLoaded] = useState(false)
  const [darkReady, setDarkReady] = useState(false) // the dark style is on the map, not only chosen
  const [failed, setFailed] = useState(false)
  const [tilted, setTilted] = useState(false)
  // Keeps my board in the middle until the map is dragged
  const [following, setFollowing] = useState(stops.length === 0)
  const zoomedIn = useRef(false)
  const [drag, setDrag] = useState<{ board: BoardName; lat: number; lon: number } | null>(null)
  const pitch = useRef(0)

  // A new move cancels the one before it, so each also brings the wanted tilt
  function move(options: maplibre.EaseToOptions) {
    map.current?.easeTo({ pitch: pitch.current, ...options })
  }

  useEffect(() => {
    if (!loaded || !following || choosing || !my || !map.current) return
    if (map.current.isMoving()) return // finish the move, the next position comes soon
    move({
      center: [my.lon, my.lat],
      ...(!zoomedIn.current && { zoom: CLOSE_ZOOM }),
    })
    zoomedIn.current = true
  }, [loaded, following, choosing, my])

  // From above, because a tap on a tilted building would land on the ground behind it
  useEffect(() => {
    if (!loaded || !choosing) return
    const before = pitch.current
    pitch.current = 0
    move({})
    const cancel = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancelChoosing() }
    window.addEventListener('keydown', cancel)
    return () => {
      window.removeEventListener('keydown', cancel)
      pitch.current = before
      move({})
    }
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- a new callback must not restart choosing
  }, [loaded, choosing])

  const target = selected?.position
  useEffect(() => { // below the middle, to leave room for the details above it
    if (loaded && target) move({ center: [target.lon, target.lat], offset: [0, 120] })
  }, [loaded, target])

  function showAll(animate = true) {
    const points = [...stops.map((s) => s.position), ...(remote ? [remote] : [])]
    if (!points.length) return
    const bounds = new maplibre.LngLatBounds()
    for (const { lon, lat } of points) bounds.extend([lon, lat])
    map.current?.fitBounds(bounds, { padding: { top: 60, bottom: 60, left: 70, right: 90 }, maxZoom: CLOSE_ZOOM, pitch: pitch.current, animate })
    setFollowing(false)
  }

  // Opening the panel moves the map, so the middle stays visible
  const opened = useRef(false)
  useEffect(() => {
    if (!loaded || !map.current) return
    move({ padding: { top: 0, ...padding }, duration: opened.current ? 200 : 0 })
    if (!opened.current) showAll(false)
    opened.current = true
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- showAll is only for the first time
  }, [loaded, padding])

  function locate() {
    onLocate()
    zoomedIn.current = false
    setFollowing(true)
  }

  const pinMy = drag?.board === 'my' ? drag : my
  const pinRemote = drag?.board === 'remote' ? drag : remote
  const dragging = (board: BoardName) => ({
    draggable: true,
    onDragStart: () => setFollowing(false), // the map must not move under the finger
    onDrag: ({ lngLat }: MarkerDragEvent) => setDrag({ board, lat: lngLat.lat, lon: lngLat.lng }),
    onDragEnd: ({ lngLat }: MarkerDragEvent) => {
      setDrag(null)
      onPlace(board, lngLat.lat, lngLat.lng)
    },
  })

  return (
    <div className={choosing ? 'map choosing' : 'map'} style={{ '--map-left': `${padding.left}px`, '--map-right': `${padding.right}px`, '--map-bottom': `${padding.bottom}px` } as React.CSSProperties}>
      <Map
        ref={map}
        mapLib={maplibre}
        initialViewState={LVIV}
        mapStyle={`https://tiles.openfreemap.org/styles/${dark ? 'dark' : 'liberty'}`}
        maxZoom={19}
        attributionControl={{ compact: true }}
        onStyleData={(e) => {
          hidePlaces(e)
          setDarkReady(!!e.target.getLayer(BELOW_NAMES))
        }}
        onLoad={() => { setLoaded(true); setFailed(false) }}
        onError={(e) => { console.warn('Map:', e.error.message); setFailed(true) }}
        onDragStart={() => setFollowing(false)}
        onPitchEnd={(e) => {
          if (e.originalEvent) pitch.current = e.viewState.pitch // tilted by hand
          setTilted(e.viewState.pitch > 5)
        }}
        cursor={choosing ? 'crosshair' : undefined}
        onClick={({ lngLat }) => (choosing ? onPlace(choosing, lngLat.lat, lngLat.lng) : onSelect(null))}
      >
        <NavigationControl position="bottom-right" visualizePitch />
        <MapButtons>
          <button title="My GPS position" aria-label="My GPS position" aria-pressed={following && !!my} onClick={locate}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></svg>
          </button>
          <button title="Show all results" aria-label="Show all results" disabled={!stops.length && !remote} onClick={() => showAll()}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></svg>
          </button>
          <button title={tilted ? 'View from above' : 'View in 3D'}
            onClick={() => { pitch.current = tilted ? 0 : TILT; move({}) }}>
            {tilted ? '2D' : '3D'}
          </button>
        </MapButtons>
        {/* The light style has 3D buildings, the dark one only flat ones */}
        {loaded && dark && darkReady && (
          <Layer id="dark-building-3d" type="fill-extrusion" source="openmaptiles" source-layer="building" minzoom={14}
            beforeId={BELOW_NAMES}
            paint={{
              'fill-extrusion-color': '#2a3040',
              'fill-extrusion-height': ['get', 'render_height'],
              'fill-extrusion-base': ['get', 'render_min_height'],
              'fill-extrusion-opacity': 0.8,
            }} />
        )}
        {loaded && pinMy && pinRemote && (
          <Source type="geojson" data={{
            type: 'Feature', properties: {},
            geometry: { type: 'LineString', coordinates: [[pinMy.lon, pinMy.lat], [pinRemote.lon, pinRemote.lat]] },
          }}>
            <Layer id="distance-line" type="line" layout={{ 'line-cap': 'round' }}
              paint={{ 'line-color': dark ? '#60a5fa' : '#2563eb', 'line-width': 3, 'line-dasharray': [1, 2] }} />
          </Source>
        )}

        {pinRemote && (
          <Marker longitude={pinRemote.lon} latitude={pinRemote.lat} {...dragging('remote')}>
            <BoardPin board="remote" />
          </Marker>
        )}
        {stops.map((stop) => (
          <Marker key={stop.id} longitude={stop.position.lon} latitude={stop.position.lat}
            anchor="bottom" offset={[0, -22]}>
            <button className={`stop ${qualityOf(stop.runs)}`} aria-pressed={stop.id === selected?.id}
              onClick={(e) => { e.stopPropagation(); setFollowing(false); onSelect(stop.id) }}>
              {stopLabel(stop.runs, singleSettings)}
            </button>
          </Marker>
        ))}
        {pinMy && (
          <Marker longitude={pinMy.lon} latitude={pinMy.lat} {...dragging('my')}>
            <BoardPin board="my" gps={!my?.onMap && drag?.board !== 'my'} />
          </Marker>
        )}
        {selected && (
          <Popup longitude={selected.position.lon} latitude={selected.position.lat} anchor="bottom" offset={52} maxWidth="290px"
            closeOnClick={false} onClose={() => onSelect(null)}>
            <strong>{selected.runs[0].distance === null ? 'Distance not known' : `${formatDistance(selected.runs[0].distance)} apart`}</strong>
            <ul className="runs">
              {selected.runs.map((run) => (
                <li key={run.run}><RunDetails run={run} canDelete={canDelete} onDelete={() => onDelete([run])} /></li>
              ))}
            </ul>
            {selected.runs.length > 1 && (
              <button className="btn danger" disabled={!canDelete} onClick={() => onDelete(selected.runs)}>
                Delete all {selected.runs.length} tests here
              </button>
            )}
          </Popup>
        )}
      </Map>

      {choosing && (
        <div className="map-notice row">
          <span role="status">Tap the map where {choosing === 'my' ? 'your' : 'the remote'} board is.</span>
          <button className="btn" onClick={onCancelChoosing}>Cancel</button>
        </div>
      )}
      {failed && !loaded && <p className="map-notice">The map needs internet the first time you view a place. Tests still work.</p>}
    </div>
  )
}
