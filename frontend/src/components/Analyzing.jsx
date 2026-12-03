import { useEffect, useState } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { FloatingLeaves } from './Decor'

const STEPS = [
  'Checking photo sharpness & lighting',
  'Enhancing bark and leaf texture',
  'Reading leaves, bark and crown shape',
  'Matching botanical features to species',
  'Estimating trunk girth & maturity',
  'Compiling tree profile',
]

export default function Analyzing({ photos }) {
  const [step, setStep] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1400)
    return () => clearInterval(t)
  }, [])
  const main = photos[0]

  return (
    <div className="grain relative flex min-h-[100svh] items-center justify-center overflow-hidden bg-forest-950 px-5 py-16 text-white">
      {main && <img src={main.preview} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-25 blur-2xl" />}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(16,185,129,.25),transparent_60%)]" />
      <FloatingLeaves />

      <div className="relative grid w-full max-w-4xl items-center gap-10 md:grid-cols-2">
        <div className="relative mx-auto w-full max-w-sm animate-fade-up">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] shadow-2xl shadow-emerald-500/20 ring-1 ring-white/20">
            {main && <img src={main.preview} alt="Tree being analysed" className="h-full w-full object-cover" />}
            <div className="absolute inset-0 bg-[linear-gradient(rgba(16,185,129,.12)_1px,transparent_1px),linear-gradient(90deg,rgba(16,185,129,.12)_1px,transparent_1px)] bg-[size:28px_28px]" />
            <div className="absolute inset-x-0 h-24 -translate-y-full animate-scan bg-gradient-to-b from-transparent via-emerald-300/40 to-emerald-300/80">
              <div className="absolute inset-x-0 bottom-0 h-0.5 bg-emerald-200 shadow-[0_0_20px_4px_#6ee7b7]" />
            </div>
          </div>
          {photos.length > 1 && (
            <div className="absolute -bottom-5 -right-3 flex -space-x-3">
              {photos.slice(1).map((p) => (
                <img key={p.id} src={p.preview} alt="" className="h-16 w-16 rounded-2xl object-cover ring-4 ring-forest-950" />
              ))}
            </div>
          )}
        </div>

        <div className="animate-fade-up" style={{ animationDelay: '.1s' }}>
          <p className="label-caps text-emerald-300/80">Analysing</p>
          <h2 className="mt-2 font-display text-4xl font-semibold tracking-tight">Reading the tree…</h2>
          <ul className="mt-8 space-y-3" aria-live="polite">
            {STEPS.map((s, i) => (
              <li key={s} className={`flex items-center gap-3 transition duration-500 ${i > step ? 'opacity-30' : 'opacity-100'}`}>
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${i < step ? 'bg-emerald-500' : i === step ? 'bg-white/15' : 'bg-white/5'}`}>
                  {i < step ? <Check className="h-4 w-4" /> : i === step ? <Loader2 className="h-4 w-4 animate-spin text-emerald-300" /> : null}
                </span>
                <span className={i === step ? 'font-semibold' : 'text-emerald-50/80'}>{s}</span>
              </li>
            ))}
          </ul>
          <div className="mt-8 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-lime-300 to-emerald-400 bg-[length:200%_100%] animate-shimmer transition-all duration-1000"
              style={{ width: `${((step + 1) / STEPS.length) * 92}%` }} />
          </div>
        </div>
      </div>
    </div>
  )
}
