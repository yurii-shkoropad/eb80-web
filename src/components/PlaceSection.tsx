import { formatDistance, type Position } from '../lib/place.ts'
import { Section } from './Section.tsx'

interface Props {
  base: Position | null
  onSetBase(): void
  distanceByHand: string
  onDistanceByHand(value: string): void
  note: string
  onNote(value: string): void
}

export function PlaceSection({ base, onSetBase, distanceByHand, onDistanceByHand, note, onNote }: Props) {
  const summary = distanceByHand !== '' ? `Distance by hand: ${formatDistance(Number(distanceByHand))}`
    : base ? `Base set ${new Date(base.at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}, ±${Math.round(base.accuracy)} m`
    : 'Base position not set'
  return (
    <Section title="Place" summary={summary}>
      {base && <button className="btn" onClick={onSetBase}>Move the base here</button>}
      <label>
        Distance by hand, metres
        <input type="number" inputMode="numeric" min="0" placeholder="use GPS"
          value={distanceByHand} onChange={(e) => onDistanceByHand(e.target.value)} />
      </label>
      <label>
        Note
        <input type="text" placeholder="e.g. behind the school"
          value={note} onChange={(e) => onNote(e.target.value)} />
      </label>
    </Section>
  )
}
