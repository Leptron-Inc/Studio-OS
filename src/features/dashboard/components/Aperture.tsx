/**
 * The Studio Pulse lens: a camera aperture with a slowly breathing iris and a thin orbit ring with a few drifting dots.
 * Decorative (aria-hidden): everything it stands for is written out in the callouts beside it. CSS animation only.
 */
export function Aperture({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden className={className}>
      <defs>
        <radialGradient id="pulse-iris" cx="40%" cy="35%" r="75%">
          <stop offset="0%" stopColor="#FFF3D6" />
          <stop offset="45%" stopColor="#F4B96A" />
          <stop offset="100%" stopColor="#E58A8A" />
        </radialGradient>
        <linearGradient id="pulse-rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F4B96A" />
          <stop offset="55%" stopColor="#EFA3A0" />
          <stop offset="100%" stopColor="#BFB0EE" />
        </linearGradient>
      </defs>
      {/* orbit ring and drifting dots */}
      <circle cx="100" cy="100" r="92" fill="none" stroke="#1B1713" strokeOpacity="0.14" strokeWidth="1" strokeDasharray="1.5 5" />
      <g className="orbit" style={{ ["--orbit-s" as string]: "55s" }}>
        <circle cx="100" cy="8" r="3.2" fill="#F4B96A" />
        <circle cx="192" cy="100" r="2.2" fill="#BFB0EE" />
      </g>
      <g className="orbit" style={{ ["--orbit-s" as string]: "80s", animationDirection: "reverse" }}>
        <circle cx="31" cy="165" r="2.8" fill="#EFA3A0" />
        <circle cx="100" cy="192" r="1.8" fill="#A9CBA7" />
      </g>
      {/* lens */}
      <circle cx="100" cy="100" r="70" fill="none" stroke="url(#pulse-rim)" strokeWidth="2" />
      <circle cx="100" cy="100" r="66" fill="#1B1713" />
      <circle cx="100" cy="100" r="60" fill="none" stroke="#fff" strokeOpacity="0.28" strokeWidth="3" strokeDasharray="0.8 3.6" />
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d="M100 42 L134 66 L100 100 Z" fill="#2E261E" stroke="#5A4B3B" strokeWidth="0.6" transform={`rotate(${i * 45} 100 100)`} />
      ))}
      <circle cx="100" cy="100" r="22" fill="#14100C" />
      <circle className="iris" cx="100" cy="100" r="17" fill="url(#pulse-iris)" />
      <circle cx="93" cy="93" r="4" fill="#fff" fillOpacity="0.7" />
    </svg>
  );
}
