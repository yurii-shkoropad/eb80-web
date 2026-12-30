import type { Position } from '../lib/place.ts'

interface Props {
  base: Position | null
  onSetBase(): void
  distanceByHand: string
  onDistanceByHand(value: string): void
  note: string
  onNote(value: string): void
}

export function PlacePanel({ base, onSetBase, distanceByHand, onDistanceByHand, note, onNote }: Props) {
  return (
    <section>
      <h2>1. Place</h2>
      <p className="hint">Stand next to the base and tap this before you walk away.</p>
      <button onClick={onSetBase}>Base is here</button>
      <p className="hint">
        {base
          ? `Base set at ${new Date(base.at).toLocaleString()} (±${Math.round(base.accuracy)} m)`
          : 'Base position not set'}
      </p>
      <label>
        Distance by hand, metres (used instead of GPS)
        <input type="number" inputMode="numeric" min="0" placeholder="use GPS"
          value={distanceByHand} onChange={(e) => onDistanceByHand(e.target.value)} />
      </label>
      <label>
        Note
        <input type="text" placeholder="e.g. behind the school"
          value={note} onChange={(e) => onNote(e.target.value)} />
      </label>
    </section>
  )
}
