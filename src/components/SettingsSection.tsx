import { useState } from 'react'
import {
  BANDS, BIT_RATES, describePlan, formatBitRate, frequencyOf, isFlrc, parseFrequency, SPREADING_FACTORS, withBand, withMode,
  type Band, type TestPlan,
} from '../lib/settings.ts'
import type { Theme } from '../hooks/useTheme.ts'
import { Section } from './Section.tsx'

interface Props {
  plan: TestPlan
  onChange(plan: TestPlan): void
  disabled: boolean
  theme: Theme
  onTheme(theme: Theme): void
}

const PING_COUNTS = [5, 10, 20, 50]
const THEMES: [Theme, string][] = [['light', 'Light'], ['dark', 'Dark']]

export function SettingsSection({ plan, onChange, disabled, theme, onTheme }: Props) {
  const { settings } = plan
  const band = BANDS[settings.band]
  const change = (part: Partial<typeof settings>) => onChange({ ...plan, settings: { ...settings, ...part } })

  return (
    <Section title="Settings" summary={describePlan(plan)}>
      <fieldset disabled={disabled}>
        <div className="grid">
          <label>
            Band
            <select value={settings.band}
              onChange={(e) => change(withBand(settings, e.target.value as Band))}>
              {Object.entries(BANDS).map(([name, { label }]) => <option key={name} value={name}>{label}</option>)}
            </select>
          </label>
          <FrequencyInput key={`${settings.band} ${frequencyOf(settings)}`} band={settings.band}
            value={frequencyOf(settings)} onChange={(freq) => change({ freq })} />
          <label>
            Mode
            <select value={isFlrc(settings) ? 'flrc' : 'lora'} onChange={(e) => change(withMode(settings, e.target.value === 'flrc'))}>
              <option value="lora">LoRa</option>
              <option value="flrc">FLRC</option>
            </select>
          </label>
          {isFlrc(settings) ? (
            <NumberSelect label="Bit rate" values={BIT_RATES} format={formatBitRate}
              value={settings.bw} onChange={(bw) => change({ bw })} />
          ) : (
            <>
              <NumberSelect label="Spreading factor" values={SPREADING_FACTORS} format={(v) => `SF${v}`}
                value={settings.sf} onChange={(sf) => change({ sf })} />
              <NumberSelect label="Bandwidth" values={band.bandwidths} format={(v) => `${v / 1000} kHz`}
                value={settings.bw} onChange={(bw) => change({ bw })} />
            </>
          )}
          <NumberSelect label="Power" values={band.powers} format={(v) => `${v} dBm`}
            value={settings.power} onChange={(power) => change({ power })} />
          <NumberSelect label="Pings in a test" values={PING_COUNTS} format={String}
            value={plan.pings} onChange={(pings) => onChange({ ...plan, pings })} />
        </div>
      </fieldset>
      <div role="group" aria-labelledby="theme">
        <h2 id="theme">Theme</h2>
        <div className="switch">
          {THEMES.map(([name, label]) => (
            <button key={name} aria-pressed={theme === name} onClick={() => onTheme(name)}>{label}</button>
          ))}
        </div>
      </div>
    </Section>
  )
}

/** Takes over what was typed on Enter or when leaving the field. */
function FrequencyInput({ band, value, onChange }: { band: Band, value: number, onChange(value: number): void }) {
  const [text, setText] = useState(String(value / 1e6))
  const [refused, setRefused] = useState('')
  const { from, to } = BANDS[band].frequencies

  function finish() {
    const hz = parseFrequency(text, band)
    setRefused(hz === null ? text : '')
    setText(String((hz ?? value) / 1e6))
    if (hz !== null && hz !== value) onChange(hz)
  }

  return (
    <label>
      Frequency, MHz
      <input type="text" inputMode="decimal" enterKeyHint="done" autoComplete="off" value={text}
        onChange={(e) => setText(e.target.value)} onFocus={(e) => e.target.select()} onBlur={finish}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      {refused && <span className="hint" role="alert">Not {refused}: use {from / 1e6} to {to / 1e6}</span>}
    </label>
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
