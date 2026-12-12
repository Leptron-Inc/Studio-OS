/** The Studio OS mark: a camera aperture (eight blades round a lit centre). Static; the animated one is the Studio Pulse lens. */
export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <circle cx="16" cy="16" r="16" fill="#1B1713" />
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d="M16 5.5 L21.2 9.2 L16 16 Z" fill="#3A3027" stroke="#524437" strokeWidth="0.4" transform={`rotate(${i * 45} 16 16)`} />
      ))}
      <circle cx="16" cy="16" r="4" fill="#F4B96A" />
    </svg>
  );
}
