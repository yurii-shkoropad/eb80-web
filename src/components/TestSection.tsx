import {
  BANDS, describe, describePlan, PRESETS, SPREADING_FACTORS, type Band, type Settings, type TestPlan,
} from '../lib/settings.ts'
import { Section } from './Section.tsx'

interface Props {
  plan: TestPlan
  onChange(change: Partial<TestPlan>): void
  disabled: boolean
}

const PING_COUNTS = [5, 10, 20, 50]

export function TestSection({ plan, onChange, disabled }: Props) {
  const toggle = (name: string) => onChange({
    several: plan.several.includes(name) ? plan.several.filter((n) => n !== name) : [...plan.several, name],
  })
  return (
    <Section title="What to test" summary={describePlan(plan)}>
      <fieldset disabled={disabled}>
        <div className="tabs">
          <button aria-pressed={plan.mode === 'several'} onClick={() => onChange({ mode: 'several' })}>Several in a row</button>
          <button aria-pressed={plan.mode === 'one'} onClick={() => onChange({ mode: 'one' })}>One setting</button>
        </div>
        {plan.mode === 'one'
          ? <OneSetting value={plan.one} onChange={(one) => onChange({ one })} />
          : PRESETS.map(describe).map((name) => (
            <label key={name} className="tick">
              <input type="checkbox" checked={plan.several.includes(name)} onChange={() => toggle(name)} />
              {name}
            </label>
          ))}
        <NumberSelect label="Pings for each" values={PING_COUNTS} format={String}
          value={plan.pings} onChange={(pings) => onChange({ pings })} />
      </fieldset>
    </Section>
  )
}

function OneSetting({ value, onChange }: { value: Settings; onChange(value: Settings): void }) {
  const band = BANDS[value.band]
  return (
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
