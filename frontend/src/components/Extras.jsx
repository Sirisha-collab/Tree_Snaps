import { useState } from 'react'
import { CircleCheck, CircleX, PencilLine, Loader2, ScanEye, HelpCircle } from 'lucide-react'

/** Two short lines: "Why" and "When". */
function WhyWhen({ why, when }) {
  if (!why && !when) return null
  return (
    <div className="mt-1.5 space-y-0.5 text-[13px] leading-snug">
      {why && <p className="text-forest-900/75"><span className="font-bold text-emerald-700">Why: </span>{why}</p>}
      {when && <p className="text-forest-900/75"><span className="font-bold text-bark-700">When: </span>{when}</p>}
    </div>
  )
}

export function UsesList({ uses }) {
  if (!uses?.length) return <p className="text-sm text-forest-900/50">No documented uses found.</p>
  return (
    <ul className="space-y-3">
      {uses.map((u, i) => {
        const item = typeof u === 'string' ? { use: u } : u
        return (
          <li key={i} className="rounded-2xl bg-cream-100/70 p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-bold">{item.use}</p>
              {item.part && <span className="chip bg-rose-50 py-0.5 text-rose-700">{item.part}</span>}
            </div>
            <WhyWhen why={item.why} when={item.when} />
          </li>
        )
      })}
    </ul>
  )
}

const VERDICT = {
  edible: { label: 'Edible', cls: 'bg-emerald-100 text-emerald-800' },
  'partly edible': { label: 'Partly edible', cls: 'bg-amber-100 text-amber-800' },
  'not edible': { label: 'Not edible', cls: 'bg-rose-100 text-rose-800' },
  unknown: { label: 'Unknown', cls: 'bg-forest-900/5 text-forest-900/60' },
}

export function Edibility({ data }) {
  if (!data) return <p className="text-sm text-forest-900/50">No edibility information.</p>
  const v = VERDICT[data.verdict] || VERDICT.unknown
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`chip ${v.cls}`}>{v.label}</span>
      </div>
      {data.summary && <p className="mt-3 text-sm leading-relaxed text-forest-900/80">{data.summary}</p>}
      <ul className="mt-4 space-y-3">
        {data.parts?.map((p) => (
          <li key={p.part} className="flex gap-3 rounded-2xl bg-cream-100/70 p-3.5">
            {p.edible
              ? <CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-label="Edible" />
              : <CircleX className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" aria-label="Not edible" />}
            <div className="min-w-0">
              <p className="font-bold">{p.part} <span className={`text-xs font-semibold ${p.edible ? 'text-emerald-700' : 'text-rose-600'}`}>· {p.edible ? 'edible' : 'not edible'}</span></p>
              <WhyWhen why={p.why} when={p.when} />
            </div>
          </li>
        ))}
      </ul>
      {data.disclaimer && <p className="mt-4 text-xs leading-relaxed text-forest-900/50">{data.disclaimer}</p>}
    </div>
  )
}

export function LookalikeChecks({ checks, chosen }) {
  if (!checks?.length) return null
  return (
    <div className="mt-5">
      <p className="label-caps mb-2 flex items-center gap-1.5"><ScanEye className="h-3.5 w-3.5" /> How it was told apart</p>
      <ul className="divide-y divide-forest-900/5 overflow-hidden rounded-2xl ring-1 ring-forest-900/5">
        {checks.map((c, i) => {
          const match = chosen && c.supports?.toLowerCase().includes(chosen.toLowerCase())
          return (
            <li key={i} className="bg-white/70 px-3.5 py-2.5 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-bold">{c.feature}</span>
                <span className={`shrink-0 text-xs italic ${match ? 'text-emerald-700' : 'text-forest-900/50'}`}>{c.supports}</span>
              </div>
              <p className="mt-0.5 text-forest-900/70">{c.observed}</p>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** "Not right? Tell us what it is" – re-checks the stored photos against the user's suggestion. */
export function CorrectionBar({ result, onCorrect }) {
  const [hint, setHint] = useState('')
  const [busy, setBusy] = useState(false)
  const suggestions = (result.identification.alternatives || []).map((a) => a.common_name).slice(0, 3)
  const submit = async (value) => {
    const v = (value ?? hint).trim()
    if (v.length < 2 || busy) return
    setBusy(true)
    try { await onCorrect(v) } finally { setBusy(false) }
  }
  return (
    <div className="mt-6 flex flex-col gap-4 rounded-3xl border border-forest-900/10 bg-white/60 p-5 backdrop-blur animate-fade-up lg:flex-row lg:items-center">
      <div className="flex items-start gap-3 lg:w-72 lg:shrink-0">
        <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
        <div>
          <p className="font-bold">Not the right tree?</p>
          <p className="text-sm text-forest-900/60">Tell us what you think it is. The AI re-checks your photos against it.</p>
        </div>
      </div>
      <form className="flex flex-1 flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <div className="relative flex-1">
          <PencilLine className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-900/35" />
          <input value={hint} onChange={(e) => setHint(e.target.value)} maxLength={60} placeholder="e.g. Peepal"
            className="input pl-10" aria-label="Your species suggestion" />
        </div>
        <button type="submit" disabled={hint.trim().length < 2 || busy} className="btn-primary px-5 py-3 text-sm">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanEye className="h-4 w-4" />} Re-check
        </button>
      </form>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-forest-900/50">Maybe:</span>
          {suggestions.map((s) => (
            <button key={s} onClick={() => submit(s)} disabled={busy}
              className="chip bg-emerald-50 py-1.5 text-emerald-800 ring-1 ring-emerald-600/15 transition hover:bg-emerald-100">{s}</button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Plain-language answer shown first: what tree, how old, what it's used for. */
export function QuickAnswer({ summary, confidence, onCorrect }) {
  const [busy, setBusy] = useState(false)
  if (!summary) return null
  const lead = summary.unsure ? 'This looks most like a ' : 'This is a '
  const rest = summary.sentence.replace(`${lead}${summary.name}`, '')
  const recheck = async () => {
    if (busy || !onCorrect) return
    setBusy(true)
    try { await onCorrect(summary.alternative.replace(/ tree$/i, '')) } finally { setBusy(false) }
  }
  return (
    <section className="relative mb-6 overflow-hidden rounded-[2rem] bg-gradient-to-br from-forest-900 via-forest-800 to-emerald-900 p-6 text-white shadow-2xl shadow-forest-900/25 animate-fade-up sm:p-8">
      <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-emerald-400/20 blur-3xl" />
      <p className="label-caps text-emerald-300/90">Quick answer</p>
      <p className="mt-3 font-display text-2xl leading-snug sm:text-4xl">
        {lead}<span className="font-semibold text-emerald-200">{summary.name}</span>{rest}
      </p>
      {(summary.tip || summary.alternative) && (
        <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-amber-300/15 p-4 ring-1 ring-amber-200/30 sm:flex-row sm:items-center">
          {summary.tip && <p className="flex-1 text-sm text-amber-50">{summary.tip}</p>}
          {summary.alternative && onCorrect && (
            <button onClick={recheck} disabled={busy}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-300 px-4 py-2.5 text-sm font-bold text-forest-950 transition hover:bg-amber-200 disabled:opacity-60">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanEye className="h-4 w-4" />} Check if it's a {summary.alternative}
            </button>
          )}
        </div>
      )}
      <div className="mt-6 grid gap-4 md:grid-cols-[auto_1fr]">
        <div className="rounded-2xl bg-white/10 px-5 py-4 ring-1 ring-white/15">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-200/90">Age</p>
          <p className="mt-1 font-display text-2xl text-amber-100 sm:text-3xl">{summary.age_text}</p>
          <p className="mt-1 text-xs text-emerald-50/60">Estimated range · {confidence}% sure of the species</p>
        </div>
        <div className="rounded-2xl bg-white/10 px-5 py-4 ring-1 ring-white/15">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-200/90">Uses</p>
          <ul className="mt-2 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
            {summary.uses.map((u) => (
              <li key={u} className="flex items-start gap-2 text-[15px] text-emerald-50">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300" />{u}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
