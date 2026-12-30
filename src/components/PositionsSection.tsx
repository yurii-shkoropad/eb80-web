import { describePosition, type Position } from '../lib/place.ts'
import type { BoardName } from './MapView.tsx'
import { Section } from './Section.tsx'

interface Props {
  my: Position | null
  remote: Position | null
  gpsStatus: string
  onChoose(board: BoardName): void
  onFollowGps(): void // my board
  onSetFromGps(): void // remote board
  note: string
  onNote(value: string): void
}

export function PositionsSection(props: Props) {
  const { my, remote, note } = props
  const myStatus = my ? describePosition(my) : props.gpsStatus
  const summary = `Mine: ${myStatus} · Remote: ${remote ? describePosition(remote) : 'not set'}`
  return (
    <Section title="Positions" summary={summary}>
      <p className="hint">You can also drag the pins on the map.</p>
      <div>
        <h2>My board (connected to this device)</h2>
        <p className="hint">{my?.onMap ? 'Set on the map. Set it again when you move.' : myStatus}</p>
        <div className="row">
          {my?.onMap && <button className="btn" onClick={props.onFollowGps}>Use GPS</button>}
          <button className="btn" onClick={() => props.onChoose('my')}>Choose on map</button>
        </div>
      </div>
      <div>
        <h2>Remote board</h2>
        <p className="hint">
          {remote ? `${new Date(remote.at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}, ${describePosition(remote)}` : 'Not set'}
        </p>
        <div className="row">
          <button className="btn" onClick={props.onSetFromGps}>It is here</button>
          <button className="btn" onClick={() => props.onChoose('remote')}>Choose on map</button>
        </div>
      </div>
      <label>
        Note
        <input type="text" placeholder="e.g. behind the school"
          value={note} onChange={(e) => props.onNote(e.target.value)} />
      </label>
    </Section>
  )
}
