import { useState } from 'react'
import {
  BANDS, describe, describePlan, SPREADING_FACTORS, type Band, type Settings, type TestPlan,
} from '../lib/settings.ts'
import { Section } from './Section.tsx'

interface Props {
  plan: TestPlan
  onChange(plan: TestPlan): void
  disabled: boolean
}

const PING_COUNTS = [5, 10, 20, 50]

export function SettingsSection({ plan, onChange, disabled }: Props) {
  const [edited, setEdited] = useState<number | null>(null)
  const { list, pings } = plan

  const change = (index: number, part: Partial<TestPlan['list'][number]>) =>
    onChange({ ...plan, list: list.map((item, i) => (i === index ? { ...item, ...part } : item)) })

  function remove(index: number) {
    onChange({ ...plan, list: list.filter((_, i) => i !== index) })
    setEdited(null)
  }

  function add() {
    const settings = list.at(-1)?.settings ?? BANDS.sub.defaults
    onChange({ ...plan, list: [...list, { settings, on: true }] })
    setEdited(list.length)
  }

  return (
    <Section title="Settings" summary={describePlan(plan)}>
      <fieldset disabled={disabled}>
        <p className="hint">A test goes through all ticked settings, one after another.</p>
        <ul className="settings">
          {list.map(({ settings, on }, i) => (
            <li key={i}>
              <div className="setting">
                <label className="tick">
                  <input type="checkbox" checked={on} onChange={() => change(i, { on: !on })} />
                  {describe(settings)}
                </label>
                <button className="link" aria-expanded={edited === i} onClick={() => setEdited(edited === i ? null : i)}>
                  {edited === i ? 'Done' : 'Edit'}
                </button>
              </div>
              {edited === i && (
                <SettingsEditor value={settings} onChange={(changed) => change(i, { settings: changed })}
                  onRemove={() => remove(i)} />
              )}
            </li>
          ))}
        </ul>
        <button className="btn" onClick={add}>Add a setting</button>
        <NumberSelect label="Pings for each" values={PING_COUNTS} format={String}
          value={pings} onChange={(count) => onChange({ ...plan, pings: count })} />
      </fieldset>
    </Section>
  )
}

interface EditorProps {
  value: Settings
  onChange(value: Settings): void
  onRemove(): void
}

function SettingsEditor({ value, onChange, onRemove }: EditorProps) {
  const band = BANDS[value.band]
  return (
    <div className="editor">
      <div className="grid">
        <label>
          Band
          <select value={value.band}
            onChange={(e) => onChange({ ...BANDS[e.target.value as Band].defaults, sf: value.sf })}>
            {Object.entries(BANDS).map(([name, { label }]) => <option key={name} value={name}>{label}</option>)}
          </select>
        </label>
        <NumberSelect label="Spreading factor" values={SPREADING_FACTORS} format={(v) => `SF${v}`}
          value={value.sf} onChange={(sf) => onChange({ ...value, sf })} />
        <NumberSelect label="Bandwidth" values={band.bandwidths} format={(v) => `${v / 1000} kHz`}
          value={value.bw} onChange={(bw) => onChange({ ...value, bw })} />
        <NumberSelect label="Power" values={band.powers} format={(v) => `${v} dBm`}
          value={value.power} onChange={(power) => onChange({ ...value, power })} />
      </div>
      <button className="btn danger" onClick={onRemove}>Remove this setting</button>
    </div>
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
