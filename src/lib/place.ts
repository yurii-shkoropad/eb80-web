export interface Position {
  lat: number
  lon: number
  accuracy: number // metres
  at: number // ms since 1970
  onMap?: boolean // chosen on the map, not measured by GPS
}

/** Where a ping was sent from. */
export interface Place {
  distance: number | null // metres between the boards
  distanceFrom: 'gps' | 'map' | 'hand' | null // map: at least one end was chosen on the map
  position: Position | null
  note: string
}

const EARTH_RADIUS = 6371000

export function metresBetween(a: Position, b: Position) {
  const rad = Math.PI / 180
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2
  return 2 * EARTH_RADIUS * Math.asin(Math.sqrt(h))
}

/** The place of my board, the remote one is only for the distance. A distance typed by hand wins over the positions. */
export function placeFrom(
  my: Position | null, remote: Position | null, byHand: string, note: string,
): Place {
  const common = { position: my, note: note.trim() }
  if (byHand !== '') return { ...common, distance: Number(byHand), distanceFrom: 'hand' }
  if (my && remote) {
    const distanceFrom = my.onMap || remote.onMap ? 'map' : 'gps'
    return { ...common, distance: Math.round(metresBetween(my, remote)), distanceFrom }
  }
  return { ...common, distance: null, distanceFrom: null }
}

export const describePosition = (p: Position) => (p.onMap ? 'set on the map' : `GPS ±${Math.round(p.accuracy)} m`)

export function formatDistance(metres: number | null) {
  if (metres === null) return '–'
  return metres >= 1000 ? `${(metres / 1000).toFixed(2)} km` : `${metres} m`
}
