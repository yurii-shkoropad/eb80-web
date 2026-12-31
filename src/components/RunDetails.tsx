import type { Summary } from '../lib/results.ts'
import { describe } from '../lib/settings.ts'
import { qualityOf } from '../lib/stops.ts'

const received = (rssi: number | null, snr: number | null) => `RSSI ${rssi?.toFixed(1)} dBm${snr === null ? '' : `, SNR ${snr.toFixed(1)}`}`

interface Props {
  run: Summary
  canDelete: boolean
  onDelete(): void
}

/** One test: settings, answered pings and average RSSI and SNR. */
export function RunDetails({ run, canDelete, onDelete }: Props) {
  return (
    <div className="run">
      <div>
        {describe(run.settings)}
        {run.answered > 0 && (
          <div className="muted">
            My board {received(run.rssiPhone, run.snrPhone)}<br />
            Remote {received(run.rssiBase, run.snrBase)}
          </div>
        )}
      </div>
      <div className="run-side">
        <span className={`badge ${qualityOf([run])}`}>
          {run.noLink ? 'no contact' : `${run.answered} of ${run.sent}`}
        </span>
        <button className="delete" disabled={!canDelete} title="Delete this test" aria-label={`Delete the test ${describe(run.settings)}`} onClick={onDelete}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" /></svg>
        </button>
      </div>
    </div>
  )
}
