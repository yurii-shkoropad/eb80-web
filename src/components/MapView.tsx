import * as maplibre from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef, useState } from 'react'
import { Layer, Map, Marker, NavigationControl, Popup, Source, type MapRef } from 'react-map-gl/maplibre'
import { useMediaQuery } from '../hooks/useMediaQuery.ts'
import type { MapPadding } from '../hooks/usePanelPadding.ts'
import { formatDistance, type Position } from '../lib/place.ts'
import { qualityOf, stopLabel, type Stop } from '../lib/stops.ts'
import { RunDetails } from './RunDetails.tsx'

maplibre.setWorkerUrl(workerUrl)

const LVIV = { longitude: 24.03, latitude: 49.84, zoom: 12 }
const TILT = 50
const CLOSE_ZOOM = 16

interface Props {
  base: Position | null
  here: Position | null
  stops: Stop[]
  singleSettings: boolean // all stops show the same settings
  selected: Stop | null
  onSelect(id: string | null): void
  onLocate(): void
  padding: MapPadding
}

export function MapView({ base, here, stops, singleSettings, selected, onSelect, onLocate, padding }: Props) {
  const map = useRef<MapRef>(null)
  const dark = useMediaQuery('(prefers-color-scheme: dark)')
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [tilted, setTilted] = useState(true)
  // Keeps the phone in the middle until the map is dragged
  const [following, setFollowing] = useState(stops.length === 0)
  const zoomedIn = useRef(false)

  useEffect(() => {
    if (!loaded || !following || !here || !map.current) return
    if (map.current.isMoving()) return // finish the move, the next position comes soon
    map.current.easeTo({
      center: [here.lon, here.lat],
      ...(!zoomedIn.current && { zoom: CLOSE_ZOOM }),
    })
    zoomedIn.current = true
  }, [loaded, following, here])

  const target = selected?.position
  useEffect(() => { // below the middle, to leave room for the details above it
    if (loaded && target) map.current?.easeTo({ center: [target.lon, target.lat], offset: [0, 120] })
  }, [loaded, target])

  function showAll(animate = true) {
    const points = [...stops.map((s) => s.position), ...(base ? [base] : [])]
    if (!points.length) return
    const bounds = new maplibre.LngLatBounds()
    for (const { lon, lat } of points) bounds.extend([lon, lat])
    map.current?.fitBounds(bounds, { padding: { top: 60, bottom: 40, left: 50, right: 90 }, maxZoom: CLOSE_ZOOM, pitch: map.current.getPitch(), animate })
    setFollowing(false)
  }

  // Opening the panel moves the map, so the middle stays visible
  const opened = useRef(false)
  useEffect(() => {
    if (!loaded || !map.current) return
    map.current.easeTo({ padding: { top: 0, right: 0, ...padding }, duration: opened.current ? 200 : 0 })
    if (!opened.current) showAll(false)
    opened.current = true
  // oxlint-disable-next-line react-hooks/exhaustive-deps -- showAll is only for the first time
  }, [loaded, padding])

  function locate() {
    onLocate()
    zoomedIn.current = false
    setFollowing(true)
  }

  return (
    <div className="map" style={{ '--map-bottom': `${padding.bottom}px` } as React.CSSProperties}>
      <Map
        ref={map}
        mapLib={maplibre}
        initialViewState={{ ...LVIV, pitch: TILT }}
        mapStyle={`https://tiles.openfreemap.org/styles/${dark ? 'dark' : 'liberty'}`}
        maxZoom={19}
        attributionControl={{ compact: true }}
        onLoad={() => { setLoaded(true); setFailed(false) }}
        onError={(e) => { console.warn('Map:', e.error.message); setFailed(true) }}
        onDragStart={() => setFollowing(false)}
        onPitchEnd={(e) => setTilted(e.viewState.pitch > 5)}
        onClick={() => onSelect(null)}
      >
        <NavigationControl position="top-right" visualizePitch />
        {/* The light style has 3D buildings, the dark one only flat ones */}
        {loaded && dark && (
          <Layer id="dark-building-3d" type="fill-extrusion" source="openmaptiles" source-layer="building" minzoom={14}
            beforeId="highway_name_other"
            paint={{
              'fill-extrusion-color': '#2a3040',
              'fill-extrusion-height': ['get', 'render_height'],
              'fill-extrusion-base': ['get', 'render_min_height'],
              'fill-extrusion-opacity': 0.8,
            }} />
        )}
        {loaded && base && here && (
          <Source type="geojson" data={{
            type: 'Feature', properties: {},
            geometry: { type: 'LineString', coordinates: [[base.lon, base.lat], [here.lon, here.lat]] },
          }}>
            <Layer id="distance-line" type="line" layout={{ 'line-cap': 'round' }}
              paint={{ 'line-color': dark ? '#60a5fa' : '#2563eb', 'line-width': 3, 'line-dasharray': [1, 2] }} />
          </Source>
        )}

        {base && (
          <Marker longitude={base.lon} latitude={base.lat} anchor="top">
            <div className="base-marker">Base</div>
          </Marker>
        )}
        {stops.map((stop) => (
          <Marker key={stop.id} longitude={stop.position.lon} latitude={stop.position.lat}
            anchor="bottom" offset={[0, -14]}>
            <button className={`stop ${qualityOf(stop.runs)}`} aria-pressed={stop.id === selected?.id}
              onClick={(e) => { e.stopPropagation(); setFollowing(false); onSelect(stop.id) }}>
              {stopLabel(stop.runs, singleSettings)}
            </button>
          </Marker>
        ))}
        {here && (
          <Marker longitude={here.lon} latitude={here.lat}>
            <div className="here-marker" role="img" aria-label="You are here" />
          </Marker>
        )}
        {selected && (
          <Popup longitude={selected.position.lon} latitude={selected.position.lat} anchor="bottom" offset={48} maxWidth="290px"
            closeOnClick={false} onClose={() => onSelect(null)}>
            <strong>{formatDistance(selected.runs[0].distance)} from the base</strong>
            <ul className="runs">
              {selected.runs.map((run) => <li key={run.run}><RunDetails run={run} /></li>)}
            </ul>
          </Popup>
        )}
      </Map>

      <div className="map-buttons">
        <button title="My position" aria-label="My position" aria-pressed={following && !!here} onClick={locate}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></svg>
        </button>
        <button title="Show all results" aria-label="Show all results" disabled={!stops.length && !base} onClick={() => showAll()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></svg>
        </button>
        <button title={tilted ? 'View from above' : 'View in 3D'}
          onClick={() => map.current?.easeTo({ pitch: tilted ? 0 : TILT })}>
          {tilted ? '2D' : '3D'}
        </button>
      </div>
      {failed && !loaded && <p className="map-notice">The map needs internet the first time you view a place. Tests still work.</p>}
    </div>
  )
}
