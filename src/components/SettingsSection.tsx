import { BANDS, describePlan, SPREADING_FACTORS, type Band, type TestPlan } from '../lib/settings.ts'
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
              onChange={(e) => change({ ...BANDS[e.target.value as Band].defaults, sf: settings.sf })}>
              {Object.entries(BANDS).map(([name, { label }]) => <option key={name} value={name}>{label}</option>)}
            </select>
          </label>
          <NumberSelect label="Spreading factor" values={SPREADING_FACTORS} format={(v) => `SF${v}`}
            value={settings.sf} onChange={(sf) => change({ sf })} />
          <NumberSelect label="Bandwidth" values={band.bandwidths} format={(v) => `${v / 1000} kHz`}
            value={settings.bw} onChange={(bw) => change({ bw })} />
          <NumberSelect label="Power" values={band.powers} format={(v) => `${v} dBm`}
            value={settings.power} onChange={(power) => change({ power })} />
        </div>
        <NumberSelect label="Pings in a test" values={PING_COUNTS} format={String}
          value={plan.pings} onChange={(pings) => onChange({ ...plan, pings })} />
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
