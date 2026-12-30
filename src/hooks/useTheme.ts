import { useLayoutEffect } from 'react'
import { useMediaQuery } from './useMediaQuery.ts'
import { useStored } from './useStored.ts'

export type Theme = 'light' | 'dark'

/** The chosen theme. Until one is chosen, it is the theme of the device. */
export function useTheme() {
  const [chosen, setChosen] = useStored<Theme | null>('range-test-theme', null)
  const deviceIsDark = useMediaQuery('(prefers-color-scheme: dark)')
  const theme = chosen ?? (deviceIsDark ? 'dark' : 'light')

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#151b27' : '#ffffff')
  }, [theme])

  return [theme, (value: Theme) => setChosen(() => value)] as const
}
