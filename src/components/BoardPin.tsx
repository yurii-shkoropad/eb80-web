interface Props {
  board: 'my' | 'remote'
  gps?: boolean // the position follows GPS
}

/** Round marker with a small board and its antenna. */
export function BoardPin({ board, gps }: Props) {
  const name = board === 'my' ? 'Me' : 'Remote'
  return (
    <div className={`pin ${board}${gps ? ' gps' : ''}`} title={`${board === 'my' ? 'My board' : 'Remote board'}, drag to move`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7.5 11V4" />
        <path d="M11 6.5a3.5 3.5 0 0 0 0-5M14.3 8.2a7 7 0 0 0 0-8" transform="translate(0 .8)" />
        <rect x="4" y="11" width="16" height="10.5" rx="2" />
        <rect className="chip" x="9.5" y="14" width="5" height="4.5" rx=".8" />
        <circle className="chip" cx="7.5" cy="4" r="1.6" />
      </svg>
      <span>{name}</span>
    </div>
  )
}
