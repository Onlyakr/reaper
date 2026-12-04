/** The scythe from design/brand/mark.svg. One colour: it takes the text colour. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <path
        d="M15.6 22.4 L18.6 2.6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path d="M19.2 2.4 C12 0 4.4 2.6 1.2 12.4 C5.4 6.2 11.6 4.8 18.4 6.2 Z" fill="currentColor" />
    </svg>
  );
}
