import { describePosition, formatDistance, type Position } from '../lib/place.ts'
import type { Choosing } from './MapView.tsx'
import { Section } from './Section.tsx'

interface Props {
  base: Position | null
  me: Position | null
  gpsStatus: string
  onBaseIsHere(): void
  onChoose(what: Choosing): void
  onUseGps(): void
  distanceByHand: string
  onDistanceByHand(value: string): void
  note: string
  onNote(value: string): void
}

export function PositionsSection(props: Props) {
  const { base, me, distanceByHand, note } = props
  const mine = me ? describePosition(me) : props.gpsStatus
  const summary = distanceByHand !== '' ? `Distance by hand: ${formatDistance(Number(distanceByHand))}`
    : `Base ${base ? 'set' : 'not set'} · You: ${mine}`
  return (
    <Section title="Positions" summary={summary}>
      <div>
        <h2>Base</h2>
        <p className="hint">
          {base ? `${new Date(base.at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}, ${describePosition(base)}` : 'Not set'}
        </p>
        <div className="row">
          <button className="btn" onClick={props.onBaseIsHere}>Base is here</button>
          <button className="btn" onClick={() => props.onChoose('base')}>Choose on map</button>
        </div>
      </div>
      <div>
        <h2>You</h2>
        <p className="hint">{me?.onMap ? 'Set on the map. Set it again when you move.' : mine}</p>
        <div className="row">
          {me?.onMap && <button className="btn" onClick={props.onUseGps}>Use GPS</button>}
          <button className="btn" onClick={() => props.onChoose('me')}>Choose on map</button>
        </div>
      </div>
      <label>
        Distance by hand, metres
        <input type="number" inputMode="numeric" min="0" placeholder="from the positions"
          value={distanceByHand} onChange={(e) => props.onDistanceByHand(e.target.value)} />
      </label>
      <label>
        Note
        <input type="text" placeholder="e.g. behind the school"
          value={note} onChange={(e) => props.onNote(e.target.value)} />
      </label>
    </Section>
  )
}
