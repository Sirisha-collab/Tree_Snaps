// Decorative, dependency-free SVG pieces.

export function Logo({ className = 'h-9 w-9' }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="lg-leaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6ee7b7" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="#052e22" />
      <circle cx="32" cy="25" r="14" fill="url(#lg-leaf)" />
      <circle cx="22" cy="31" r="9" fill="#10b981" />
      <circle cx="42" cy="31" r="9" fill="#10b981" />
      <rect x="29" y="33" width="6" height="19" rx="2.5" fill="#b7793f" />
      <path d="M8 22V12a4 4 0 0 1 4-4h10M56 22V12a4 4 0 0 0-4-4H42M8 42v10a4 4 0 0 0 4 4h10M56 42v10a4 4 0 0 1-4 4H42"
        stroke="#a7f3d0" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity=".7" />
    </svg>
  )
}

/** Layered forest silhouettes – used behind the hero photo (and as a fallback if it can't load). */
export function ForestBackdrop({ className = '' }) {
  const tree = (x, s, color, key) => (
    <g key={key} transform={`translate(${x} ${600 - 380 * s}) scale(${s})`} fill={color}>
      <path d="M50 0 L95 130 L70 130 L110 240 L80 240 L120 360 L-20 360 L20 240 L-10 240 L30 130 L5 130 Z" />
      <rect x="42" y="355" width="16" height="30" />
    </g>
  )
  const rows = [
    { color: '#0f5132', s: 0.55, y: 0, n: 22, off: 0 },
    { color: '#0a3d2e', s: 0.75, y: 0, n: 16, off: 40 },
    { color: '#052e22', s: 1.0, y: 0, n: 11, off: 10 },
  ]
  return (
    <svg viewBox="0 0 1600 600" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b3b2c" />
          <stop offset=".55" stopColor="#1f6f4f" />
          <stop offset="1" stopColor="#c9d8a6" />
        </linearGradient>
        <radialGradient id="sun" cx=".7" cy=".25" r=".5">
          <stop offset="0" stopColor="#fef3c7" stopOpacity=".9" />
          <stop offset="1" stopColor="#fef3c7" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1600" height="600" fill="url(#sky)" />
      <rect width="1600" height="600" fill="url(#sun)" />
      {rows.map((r, ri) =>
        Array.from({ length: r.n }).map((_, i) =>
          tree(r.off + (i * 1600) / r.n + ((i * 37) % 23), r.s * (0.85 + ((i * 13) % 7) / 20), r.color, `${ri}-${i}`),
        ),
      )}
    </svg>
  )
}

export function Leaf({ className = '', style }) {
  return (
    <svg viewBox="0 0 40 40" className={className} style={style} aria-hidden="true">
      <path d="M6 34C6 16 18 5 36 4c-1 18-12 30-30 30Z" fill="currentColor" />
      <path d="M6 34C14 24 22 16 32 8" stroke="rgba(0,0,0,.18)" strokeWidth="1.4" fill="none" />
    </svg>
  )
}

export function FloatingLeaves() {
  const leaves = [
    { l: '8%', t: '22%', s: 22, d: '0s', c: 'text-emerald-300/50' },
    { l: '86%', t: '18%', s: 30, d: '1.5s', c: 'text-lime-200/40' },
    { l: '72%', t: '70%', s: 18, d: '3s', c: 'text-emerald-200/40' },
    { l: '18%', t: '78%', s: 26, d: '2s', c: 'text-amber-200/40' },
    { l: '50%', t: '12%', s: 14, d: '4s', c: 'text-emerald-100/40' },
  ]
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {leaves.map((f, i) => (
        <Leaf
          key={i}
          className={`absolute animate-float ${f.c}`}
          style={{ left: f.l, top: f.t, width: f.s, height: f.s, animationDelay: f.d }}
        />
      ))}
    </div>
  )
}
