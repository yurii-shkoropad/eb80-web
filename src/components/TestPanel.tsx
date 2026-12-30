import { useState } from 'react'
import { BANDS, describe, PRESETS, SPREADING_FACTORS, testSeconds, type Band, type Settings } from '../lib/settings.ts'

interface Props {
  connected: boolean
  running: boolean
  onStart(list: Settings[], pings: number): void
  onStop(): void
}

const PING_COUNTS = [5, 10, 20, 50]

export function TestPanel({ connected, running, onStart, onStop }: Props) {
  const [settings, setSettings] = useState<Settings>(BANDS.sub.defaults)
  const [pings, setPings] = useState(10)
  const [ticked, setTicked] = useState(() => PRESETS.map((p) => p.ticked))

  const band = BANDS[settings.band]
  const chosen = PRESETS.filter((_, i) => ticked[i]).map((p) => p.settings)
  const minutes = Math.round(chosen.reduce((sum, s) => sum + testSeconds(s, pings), 0) / 60)

  function changeBand(name: Band) {
    setSettings({ ...BANDS[name].defaults, sf: settings.sf })
  }

  return (
    <section>
      <h2>2. Test</h2>
      <div className="grid">
        <label>
          Band
          <select value={settings.band} onChange={(e) => changeBand(e.target.value as Band)}>
            {Object.entries(BANDS).map(([name, { label }]) => <option key={name} value={name}>{label}</option>)}
          </select>
        </label>
        <NumberSelect label="Spreading factor" values={SPREADING_FACTORS} format={(v) => `SF${v}`}
          value={settings.sf} onChange={(sf) => setSettings({ ...settings, sf })} />
        <NumberSelect label="Bandwidth" values={band.bandwidths} format={(v) => `${v / 1000} kHz`}
          value={settings.bw} onChange={(bw) => setSettings({ ...settings, bw })} />
        <NumberSelect label="Power" values={band.powers} format={(v) => `${v} dBm`}
          value={settings.power} onChange={(power) => setSettings({ ...settings, power })} />
        <NumberSelect label="Pings" values={PING_COUNTS} format={String} value={pings} onChange={setPings} />
      </div>
      {!running && (
        <button className="primary wide" disabled={!connected} onClick={() => onStart([settings], pings)}>
          Test these settings
        </button>
      )}

      <h3>Or test several in a row</h3>
      {PRESETS.map((preset, i) => (
        <label key={describe(preset.settings)} className="tick">
          <input type="checkbox" checked={ticked[i]}
            onChange={() => setTicked(ticked.map((t, j) => (j === i ? !t : t)))} />
          {describe(preset.settings)}
        </label>
      ))}
      {chosen.length > 0 && <p className="hint">About {Math.max(1, minutes)} min for all ticked.</p>}
      {running ? (
        <button className="danger wide" onClick={onStop}>Stop</button>
      ) : (
        <button className="primary wide" disabled={!connected || chosen.length === 0}
          onClick={() => onStart(chosen, pings)}>
          Test all ticked
        </button>
      )}
    </section>
  )
}

interface NumberSelectProps {
  label: string
  values: number[]
  format(value: number): string
  value: number
  onChange(value: number): void
}

function NumberSelect({ label, values, format, value, onChange }: NumberSelectProps) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {values.map((v) => <option key={v} value={v}>{format(v)}</option>)}
      </select>
    </label>
  )
}
