import { useCallback, useRef, useState } from 'react'

function load<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) ?? fallback
  } catch {
    return fallback
  }
}

/** Like useState, but kept in the browser. "failed" is true if the storage is full. */
export function useStored<T>(key: string, fallback: T) {
  const [value, setValue] = useState<T>(() => load(key, fallback))
  const [failed, setFailed] = useState(false)
  const latest = useRef(value)

  const update = useCallback((change: (old: T) => T) => {
    latest.current = change(latest.current)
    setValue(latest.current)
    try {
      localStorage.setItem(key, JSON.stringify(latest.current))
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [key])

  return [value, update, failed] as const
}
