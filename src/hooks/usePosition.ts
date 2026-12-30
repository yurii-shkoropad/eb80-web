import { useEffect, useState } from 'react'
import type { Position } from '../lib/place.ts'

const TOO_OLD_MS = 30_000

/** The phone's position while "enabled" is true, or null when it is unknown or old. */
export function usePosition(enabled: boolean) {
  const [position, setPosition] = useState<Position | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled || !navigator.geolocation) return
    let expiry: ReturnType<typeof setTimeout>
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        clearTimeout(expiry)
        setPosition({ lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy, at: Date.now() })
        setError(null)
        expiry = setTimeout(() => {
          setPosition(null)
          setError('GPS signal lost')
        }, TOO_OLD_MS)
      },
      (e) => setError(e.code === e.PERMISSION_DENIED ? 'Location not allowed' : 'No GPS signal'),
      { enableHighAccuracy: true, maximumAge: 0 },
    )
    return () => {
      clearTimeout(expiry)
      navigator.geolocation.clearWatch(watch)
    }
  }, [enabled])

  const status = !enabled ? 'Location is off'
    : position ? `GPS ±${Math.round(position.accuracy)} m`
    : error ?? 'Waiting for GPS…'
  return { position, status }
}
