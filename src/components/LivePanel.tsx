import type { AnsweredPing } from '../hooks/useRangeTest.ts'
import { formatDistance } from '../lib/place.ts'
import { describe, type Settings } from '../lib/settings.ts'

interface Props {
  distance: number | null
  gpsStatus: string
  lastAnswer: AnsweredPing | null
  counts: { sent: number; answered: number }
  settings: Settings | null
}

export function LivePanel({ distance, gpsStatus, lastAnswer, counts, settings }: Props) {
  return (
    <section className="live">
      <div className="distance">
        <span>{formatDistance(distance)}</span>
        <small>{gpsStatus}</small>
      </div>
      <dl>
        <Value label="Phone board hears" value={lastAnswer && `${lastAnswer.rssiPhone} dBm`}
          detail={lastAnswer && `SNR ${lastAnswer.snrPhone} dB`} />
        <Value label="Base hears" value={lastAnswer && `${lastAnswer.rssiBase} dBm`}
          detail={lastAnswer && `SNR ${lastAnswer.snrBase} dB`} />
        <Value label="Answered" value={counts.sent > 0 && `${counts.answered} of ${counts.sent}`} />
        <Value label="Round trip" value={lastAnswer && `${lastAnswer.rttMs} ms`} />
      </dl>
      <p>Settings: {settings ? describe(settings) : '–'}</p>
    </section>
  )
}

function Value({ label, value, detail }: { label: string; value: string | false | null; detail?: string | null }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value || '–'} {detail && <small>{detail}</small>}</dd>
    </div>
  )
}
