import { useEffect, useState } from 'react'
import { toneFor } from '../lib/constants'

/** Animate from 0 to `value` once mounted. */
function useAnimatedNumber(value, duration = 1100) {
  const [n, setN] = useState(0)
  useEffect(() => {
    let raf
    const start = performance.now()
    const tick = (t) => {
      const p = Math.min(1, (t - start) / duration)
      setN(Math.round(value * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return n
}

export function ConfidenceRing({ value, label, size = 132, caption = 'confidence' }) {
  const n = useAnimatedNumber(value)
  const tone = toneFor(value)
  const r = 52
  const c = 2 * Math.PI * r
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${caption} ${value}%`}>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="currentColor" strokeWidth="10" className="text-forest-900/8" />
        <circle cx="60" cy="60" r={r} fill="none" stroke={tone.stroke} strokeWidth="10" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - n / 100)} style={{ filter: `drop-shadow(0 0 6px ${tone.stroke}66)` }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="font-display text-3xl font-semibold leading-none">{n}<span className="text-lg">%</span></p>
          <p className={`mt-1 text-[11px] font-bold uppercase tracking-wider ${tone.text}`}>{label}</p>
        </div>
      </div>
    </div>
  )
}

export function Meter({ value, className = '' }) {
  const tone = toneFor(value)
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-forest-900/8 ${className}`}>
      <div className={`h-full origin-left animate-grow rounded-full ${tone.bg}`} style={{ width: `${Math.max(3, value)}%` }} />
    </div>
  )
}

function parseRange(text) {
  const nums = (String(text || '').match(/\d[\d,]*/g) || []).map((s) => Number(s.replace(/,/g, ''))).filter((n) => n > 0 && n < 10000)
  if (!nums.length) return null
  return { lo: Math.min(...nums), hi: Math.max(...nums) }
}

/** Cross-section of a trunk: rings fill outward; the uncertain zone (min→max) glows amber. */
export function TrunkRings({ min, max }) {
  const rings = 14
  const outer = 88
  const minR = outer * (min / max)
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
      <defs>
        <radialGradient id="heart" cx=".5" cy=".5" r=".6">
          <stop offset="0" stopColor="#f6e2b6" />
          <stop offset="1" stopColor="#d6a565" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="97" fill="#5b3a1e" />
      <circle cx="100" cy="100" r={outer + 2} fill="#fbbf24" opacity=".25" />
      <circle cx="100" cy="100" r={outer} fill="url(#heart)" />
      <circle cx="100" cy="100" r={(outer + minR) / 2} fill="none" stroke="#f59e0b" strokeOpacity=".5" strokeWidth={outer - minR} />
      {Array.from({ length: rings }).map((_, i) => {
        const rr = (outer / rings) * (i + 1)
        return (
          <circle key={i} cx={100 + Math.sin(i) * 1.2} cy={100 + Math.cos(i) * 1.2} r={rr} fill="none"
            stroke="#8a5a2b" strokeOpacity={rr > minR ? 0.25 : 0.55} strokeWidth={i % 3 === 0 ? 1.4 : 0.8}
            className="origin-center animate-fade-up" style={{ animationDelay: `${i * 0.05}s` }} />
        )
      })}
      <circle cx="100" cy="100" r="3" fill="#5b3a1e" />
    </svg>
  )
}

/** Timeline: estimated age range against the species' typical lifespan. */
export function AgeTimeline({ min, max, lifespan }) {
  const life = parseRange(lifespan)
  // Keep the estimate readable: very long-lived species run off the right edge instead of squashing it.
  const scale = life ? Math.min(Math.max(max * 1.25, life.hi), Math.max(max * 3, 100)) : Math.max(max * 1.25, 20)
  const overflow = life && life.hi > scale
  const pct = (v) => `${Math.min(100, (v / scale) * 100)}%`
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round((scale * f) / 5) * 5)

  return (
    <div>
      <div className="relative h-12">
        {life && (
          <div className="absolute top-3 h-6 rounded-full bg-emerald-500/12 ring-1 ring-emerald-500/20"
            style={{ left: pct(life.lo), width: `calc(${pct(life.hi)} - ${pct(life.lo)})` }} title="Typical lifespan" />
        )}
        <div className="absolute top-5 h-2 w-full rounded-full bg-forest-900/8" />
        {overflow && <span className="absolute -top-1 right-0 text-[10px] font-bold text-emerald-700">lifespan continues to {life.hi}y →</span>}
        <div className="absolute top-4 h-4 origin-left animate-grow rounded-full bg-gradient-to-r from-amber-400 to-amber-600 shadow-lg shadow-amber-500/30"
          style={{ left: pct(min), width: `calc(${pct(max)} - ${pct(min)})`, minWidth: 10 }} />
      </div>
      <div className="relative h-5 text-[11px] font-semibold text-forest-900/45">
        {ticks.map((t, i) => (
          <span key={i} className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full" style={{ left: `${i * 25}%` }}>{t}y</span>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-4 text-xs text-forest-900/60">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-full bg-amber-500" /> Estimated age</span>
        {life && <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-full bg-emerald-500/25 ring-1 ring-emerald-500/30" /> Typical lifespan ({lifespan})</span>}
      </div>
    </div>
  )
}
