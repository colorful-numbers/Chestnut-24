export function Rosette({ size = 32 }) {
  return <svg className="book-rosette" width={size} height={size} viewBox="-22 -22 44 44" fill="none" aria-hidden="true">
    {Array.from({ length: 8 }, (_, i) => <path key={i}
      transform={'rotate(' + i*45 + ')'} d="M0 0C-1 -6 -9 -14 0 -21C8 -14 3 -6 0 0Z"
      stroke="currentColor" strokeWidth="1.35" />)}
    <circle r="3.5" fill="var(--sun)" />
  </svg>
}

export function BookMark() {
  return <span className="book-mark" aria-hidden="true">
    <Rosette /><span>Chestnut<sup>24</sup></span>
  </span>
}

export function FolioNumber({ value }) {
  return <span className="folio-number" aria-hidden="true">{String(value).padStart(2,'0')}</span>
}
