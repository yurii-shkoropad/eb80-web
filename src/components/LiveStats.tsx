import type { AnsweredPing } from '../hooks/useRangeTest.ts'
import { formatDistance } from '../lib/place.ts'

interface Props {
  distance: number | null
  positionStatus: string
  lastAnswer: AnsweredPing | null
  counts: { sent: number; answered: number }
}

const snr = (value?: number | null) => (value == null ? null : `SNR ${value}`)

export function LiveStats({ distance, positionStatus, lastAnswer, counts }: Props) {
  return (
    <dl className="stats">
      <Stat label="Distance" value={formatDistance(distance)} detail={positionStatus} />
      <Stat label="Answered" value={counts.sent > 0 && `${counts.answered} of ${counts.sent}`}
        detail={lastAnswer && `in ${lastAnswer.rttMs} ms`} />
      <Stat label="RSSI at my board" value={lastAnswer && `${lastAnswer.rssiPhone} dBm`}
        detail={snr(lastAnswer?.snrPhone)} />
      <Stat label="RSSI at remote" value={lastAnswer && `${lastAnswer.rssiBase} dBm`}
        detail={snr(lastAnswer?.snrBase)} />
    </dl>
  )
}

function Stat({ label, value, detail }: { label: string; value: string | false | null; detail: string | null }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value || '–'} <span className="muted">{detail}</span></dd>
    </div>
  )
}
