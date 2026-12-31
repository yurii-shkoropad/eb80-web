import { useId } from 'react'

interface Props<T extends string> {
  label: string
  options: [T, string][]
  value: T
  onChange(value: T): void
}

/** A few choices next to each other, one of them is on. */
export function Switch<T extends string>({ label, options, value, onChange }: Props<T>) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id}>
      <span id={id} className="switch-label">{label}</span>
      <div className="switch">
        {options.map(([name, text]) => (
          <button key={name} aria-pressed={value === name} onClick={() => onChange(name)}>{text}</button>
        ))}
      </div>
    </div>
  )
}
