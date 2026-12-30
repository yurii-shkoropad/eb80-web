import type { Summary } from '../lib/results.ts'
import { describe } from '../lib/settings.ts'
import { qualityOf } from '../lib/stops.ts'

const signal = (rssi: number | null, snr: number | null) => `${rssi?.toFixed(1)} dBm, SNR ${snr?.toFixed(1)}`

/** One test: settings, answered pings and average signal. */
export function RunDetails({ run }: { run: Summary }) {
  return (
    <>
      <div className="run-head">
        <span>{describe(run.settings)}</span>
        <span className={`badge ${qualityOf([run])}`}>
          {run.noLink ? 'no contact' : `${run.answered} of ${run.sent}`}
        </span>
      </div>
      {run.answered > 0 && (
        <div className="muted">
          My board {signal(run.rssiPhone, run.snrPhone)}<br />
          Remote {signal(run.rssiBase, run.snrBase)}
        </div>
      )}
    </>
  )
}
