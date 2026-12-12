/**
 * The Studio Pulse lens: a dark camera aperture with a slowly breathing gold iris and a thin orbit ring with a few drifting dots.
 * One accent only (gold) plus warm greys. Decorative (aria-hidden): everything it stands for is written out in the callouts.
 * CSS animation only.
 */
export function Aperture({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden className={className}>
      <defs>
        <radialGradient id="pulse-iris" cx="40%" cy="35%" r="75%">
          <stop offset="0%" stopColor="#FFF4DC" />
          <stop offset="50%" stopColor="#E2A44A" />
          <stop offset="100%" stopColor="#C27A12" />
        </radialGradient>
      </defs>
      {/* orbit ring and drifting dots */}
      <circle cx="100" cy="100" r="92" fill="none" stroke="#1B1713" strokeOpacity="0.14" strokeWidth="1" strokeDasharray="1.5 5" />
      <g className="orbit" style={{ ["--orbit-s" as string]: "55s" }}>
        <circle cx="100" cy="8" r="3.2" fill="#C27A12" />
        <circle cx="192" cy="100" r="2.2" fill="#B9B1A4" />
      </g>
      <g className="orbit" style={{ ["--orbit-s" as string]: "80s", animationDirection: "reverse" }}>
        <circle cx="31" cy="165" r="2.6" fill="#B9B1A4" />
        <circle cx="100" cy="192" r="1.8" fill="#C27A12" />
      </g>
      {/* lens */}
      <circle cx="100" cy="100" r="70" fill="none" stroke="#C27A12" strokeOpacity="0.55" strokeWidth="1.5" />
      <circle cx="100" cy="100" r="66" fill="#1B1713" />
      <circle cx="100" cy="100" r="60" fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="3" strokeDasharray="0.8 3.6" />
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d="M100 42 L134 66 L100 100 Z" fill="#2A241D" stroke="#4A3F33" strokeWidth="0.6" transform={`rotate(${i * 45} 100 100)`} />
      ))}
      <circle cx="100" cy="100" r="22" fill="#120F0B" />
      <circle className="iris" cx="100" cy="100" r="17" fill="url(#pulse-iris)" />
      <circle cx="93" cy="93" r="4" fill="#fff" fillOpacity="0.65" />
    </svg>
  );
}
