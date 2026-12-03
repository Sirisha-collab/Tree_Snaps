import { useState } from 'react'
import {
  Download, Camera, RotateCcw, AlertTriangle, Hourglass, Ruler, Leaf, Layers, Flower2, Apple, Trees,
  HeartPulse, Sprout, Bird, Globe2, ArrowUpFromLine, Timer, ShieldAlert, Lightbulb, Search, Gauge,
  ChevronDown, Zap, CheckCircle2, Loader2, Info, Network, Utensils, BadgeCheck,
} from 'lucide-react'
import { CorrectionBar, Edibility, LookalikeChecks, QuickAnswer, UsesList } from './Extras'
import { apiUrl } from '../lib/api'
import { PHOTO_LABELS, toneFor } from '../lib/constants'
import { AgeTimeline, ConfidenceRing, Meter, TrunkRings } from './Viz'

function Card({ title, icon: Icon, children, className = '', accent = 'text-emerald-600', delay = 0, pad = 'p-6' }) {
  return (
    <section className={`glass-light rounded-3xl ${pad} animate-fade-up ${className}`} style={{ animationDelay: `${delay}s` }}>
      {title && (
        <h3 className="mb-4 flex items-center gap-2.5 text-base font-bold">
          {Icon && <span className={`grid h-9 w-9 place-items-center rounded-xl bg-forest-900/5 ${accent}`}><Icon className="h-[18px] w-[18px]" /></span>}
          {title}
        </h3>
      )}
      {children}
    </section>
  )
}

function Bullets({ items, dot = 'bg-emerald-500' }) {
  if (!items?.length) return <p className="text-sm text-forest-900/50">No information available.</p>
  return (
    <ul className="space-y-2.5">
      {items.map((t) => (
        <li key={t} className="flex gap-3 text-sm leading-relaxed text-forest-900/80">
          <span className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />{t}
        </li>
      ))}
    </ul>
  )
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl bg-white/70 p-4 ring-1 ring-forest-900/5">
      <p className="label-caps flex items-center gap-1.5"><Icon className="h-3.5 w-3.5" />{label}</p>
      <p className="mt-1.5 font-semibold leading-snug">{value || '—'}</p>
    </div>
  )
}

const CHAR_ICONS = { leaves: Leaf, bark: Layers, roots: Network, flowers: Flower2, fruit: Apple, crown_shape: Trees }

export default function Results({ result, onAddPhotos, onNew, onDownload, downloading, onCorrect }) {
  const [active, setActive] = useState(0)
  const [showDisclaimer, setShowDisclaimer] = useState(false)
  const { identification: id, age, tree_info: info } = result
  const tone = toneFor(id.confidence)
  const photo = result.photos[active] || result.photos[0]
  const palette = photo?.quality?.dominant_colors || []

  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute -left-40 top-20 h-[480px] w-[480px] rounded-full bg-emerald-300/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-40 top-[600px] h-[420px] w-[420px] rounded-full bg-amber-200/30 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
        <QuickAnswer key={result.id} summary={result.summary} confidence={id.confidence} onCorrect={onCorrect} />

        {/* ------------------------------------------------ HERO */}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="animate-fade-up">
            <div className="relative overflow-hidden rounded-[2rem] bg-forest-900 shadow-2xl shadow-forest-900/25">
              <img src={apiUrl(photo.url)} alt={id.common_name} className="aspect-[4/5] w-full object-cover sm:aspect-[4/4.2]" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-5 pt-16">
                <span className="chip bg-white/90 text-forest-900">{PHOTO_LABELS[photo.label]?.name || 'Photo'}</span>
                {palette.length > 0 && (
                  <div className="mt-3 flex items-center gap-1.5" title="Dominant colours detected by OpenCV">
                    {palette.map((c) => <span key={c.hex} className="h-5 w-5 rounded-full ring-2 ring-white/70" style={{ background: c.hex }} />)}
                  </div>
                )}
              </div>
              {result.cached && <span className="absolute right-4 top-4 chip bg-forest-900/70 text-emerald-200 backdrop-blur"><Zap className="h-3.5 w-3.5" /> Instant (cached)</span>}
            </div>
            {result.photos.length > 1 && (
              <div className="mt-3 flex gap-3">
                {result.photos.map((p, i) => (
                  <button key={p.index} onClick={() => setActive(i)} aria-label={`Show photo ${i + 1}`}
                    className={`h-16 w-16 overflow-hidden rounded-2xl ring-2 transition ${i === active ? 'ring-emerald-500' : 'ring-transparent opacity-70 hover:opacity-100'}`}>
                    <img src={apiUrl(p.url)} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-6">
            <section className="glass-light relative overflow-hidden rounded-[2rem] p-6 sm:p-8 animate-fade-up" style={{ animationDelay: '.06s' }}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="chip bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/10"><CheckCircle2 className="h-3.5 w-3.5" /> Identification</span>
                {result.review === 'second_look' && <span className="chip bg-sky-50 text-sky-700 ring-1 ring-sky-600/10" title="The AI was unsure, so it took a second, careful look at the look-alikes"><BadgeCheck className="h-3.5 w-3.5" /> Double-checked</span>}
                {result.review === 'second_look_skipped' && <span className="chip bg-amber-50 text-amber-700 ring-1 ring-amber-600/15" title="Groq's free rate limit was reached, so the extra check could not run. Try again in a minute."><AlertTriangle className="h-3.5 w-3.5" /> Double-check skipped</span>}
                {result.review === 'user_hint' && <span className="chip max-w-[260px] bg-sky-50 text-sky-700 ring-1 ring-sky-600/10"><BadgeCheck className="h-3.5 w-3.5 shrink-0" /><span className="truncate">Checked vs. “{result.inputs?.species_hint}”</span></span>}
                {info.growth_habit && <span className="chip max-w-[200px] bg-forest-900/5 text-forest-900/70" title={info.growth_habit}><span className="truncate">{info.growth_habit}</span></span>}
                {info.conservation_status && <span className="chip max-w-[200px] bg-forest-900/5 text-forest-900/70" title={info.conservation_status}><span className="truncate">IUCN: {info.conservation_status}</span></span>}
              </div>
              <div className="mt-5 flex flex-col-reverse gap-6 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight text-balance sm:text-5xl">{result.summary?.name || id.common_name}</h1>
                  <p className="mt-2 font-display text-xl italic text-emerald-700">{id.scientific_name}</p>
                  {(result.summary?.also_called || id.other_common_names)?.length > 0 && (
                    <p className="mt-3 text-sm text-forest-900/60">Also called {(result.summary?.also_called || id.other_common_names).join(', ')}</p>
                  )}
                </div>
                <ConfidenceRing value={id.confidence} label={id.confidence_label} />
              </div>
              <dl className="mt-7 grid grid-cols-3 divide-x divide-forest-900/10 rounded-2xl bg-cream-100/80 py-4 text-center">
                {[['Family', id.family, false], ['Genus', id.genus, true], ['Species', id.species, true]].map(([k, v, it]) => (
                  <div key={k} className="px-2">
                    <dt className="label-caps">{k}</dt>
                    <dd className={`mt-1 truncate font-bold ${it ? 'italic' : ''}`} title={v}>{v}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 animate-fade-up" style={{ animationDelay: '.12s' }}>
              <Stat icon={Timer} label="Lifespan" value={info.typical_lifespan} />
              <Stat icon={ArrowUpFromLine} label="Height" value={info.typical_height} />
              <Stat icon={Globe2} label="Native to" value={info.native_range} />
              <Stat icon={Gauge} label="Photo quality" value={`${result.photo_quality_score}/100`} />
            </div>

            <div className="flex flex-wrap gap-3 animate-fade-up" style={{ animationDelay: '.16s' }}>
              <button onClick={onDownload} disabled={downloading} className="btn-primary flex-1 sm:flex-none">
                {downloading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />} Download PDF report
              </button>
              <button onClick={() => onAddPhotos(result)} className="btn-soft px-5 py-4"><Camera className="h-4 w-4" /> Add photos</button>
              <button onClick={onNew} className="btn-soft px-5 py-4"><RotateCcw className="h-4 w-4" /> New scan</button>
            </div>
          </div>
        </div>

        {onCorrect && <CorrectionBar key={result.id} result={result} onCorrect={onCorrect} />}

        {/* ------------------------------------------------ LOW CONFIDENCE */}
        {result.needs_more_photos && (
          <div className={`mt-8 flex flex-col gap-5 rounded-3xl border p-6 sm:flex-row sm:items-center animate-fade-up
            ${result.low_confidence ? 'border-amber-300 bg-gradient-to-br from-amber-50 to-orange-50' : 'border-emerald-200 bg-emerald-50/70'}`}>
            <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl ${result.low_confidence ? 'bg-amber-400/20 text-amber-700' : 'bg-emerald-500/15 text-emerald-700'}`}>
              {result.is_tree ? <AlertTriangle className="h-7 w-7" /> : <ShieldAlert className="h-7 w-7" />}
            </span>
            <div className="flex-1">
              <p className="text-lg font-bold">{!result.is_tree ? 'No tree detected' : result.low_confidence ? 'Low confidence: please add more photos' : 'Want a more certain answer?'}</p>
              <p className="mt-1 text-sm text-forest-900/75">{result.guidance_message}</p>
              {result.requested_views?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {result.requested_views.map((v) => (
                    <span key={v.view} className="chip bg-white text-forest-900 ring-1 ring-forest-900/10" title={v.reason}><Camera className="h-3.5 w-3.5 text-amber-600" />{v.label}</span>
                  ))}
                </div>
              )}
            </div>
            <button onClick={() => onAddPhotos(result)} className="btn-primary shrink-0"><Camera className="h-5 w-5" /> Add photos & re-analyse</button>
          </div>
        )}

        {/* ------------------------------------------------ AGE */}
        <Card className="mt-8 overflow-hidden" pad="p-0" delay={0.2}>
          <div className="grid lg:grid-cols-[300px_1fr]">
            <div className="relative flex items-center justify-center bg-gradient-to-br from-bark-700 to-[#3d2612] p-8">
              <div className="h-56 w-56 drop-shadow-2xl animate-sway"><TrunkRings min={age.min_years} max={age.max_years} /></div>
            </div>
            <div className="p-6 sm:p-8">
              <p className="label-caps flex items-center gap-1.5 text-bark-700"><Hourglass className="h-3.5 w-3.5" /> Estimated age range</p>
              <div className="mt-2 flex flex-wrap items-end gap-x-5 gap-y-2">
                <p className="font-display text-5xl font-semibold tracking-tight text-bark-700 sm:text-6xl">
                  {age.min_years}<span className="text-forest-900/30">–</span>{age.max_years}
                  <span className="ml-2 font-sans text-xl font-semibold text-forest-900/50">years</span>
                </p>
                <span className="chip mb-2 bg-cream-200 capitalize text-bark-700">{age.life_stage} tree</span>
              </div>

              <div className="mt-6"><AgeTimeline min={age.min_years} max={age.max_years} lifespan={info.typical_lifespan} /></div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-cream-100 p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold">Estimate reliability</span>
                    <span className={`font-bold ${toneFor(age.reliability).text}`}>{age.reliability}% · {age.reliability_label}</span>
                  </div>
                  <Meter value={age.reliability} className="mt-2.5" />
                  <p className="mt-2.5 text-xs leading-relaxed text-forest-900/60">{age.method_label}</p>
                </div>
                <div className="rounded-2xl bg-cream-100 p-4 text-sm">
                  <p className="font-bold">Growth data</p>
                  <p className="mt-1.5 text-forest-900/70">Growth factor <b>{age.growth_factor.min}–{age.growth_factor.max}</b> yrs per inch of diameter · <span className="capitalize">{age.growth_rate}</span> grower</p>
                  {age.trunk_diameter_cm && (
                    <p className="mt-1 text-forest-900/70">Trunk diameter <b>{age.trunk_diameter_cm.measured ? `${age.trunk_diameter_cm.min} cm (measured)` : `~${age.trunk_diameter_cm.min}–${age.trunk_diameter_cm.max} cm (visual)`}</b></p>
                  )}
                </div>
              </div>

              {age.indicators?.length > 0 && (
                <div className="mt-6">
                  <p className="label-caps mb-3">Evidence used</p>
                  <Bullets items={age.indicators} dot="bg-amber-500" />
                </div>
              )}

              {!age.circumference_cm && (
                <button onClick={() => onAddPhotos(result)} className="mt-6 flex w-full items-center gap-3 rounded-2xl border border-dashed border-bark-500/40 p-4 text-left text-sm transition hover:bg-cream-100">
                  <Ruler className="h-5 w-5 shrink-0 text-bark-700" />
                  <span><b>Improve this estimate:</b> measure the trunk circumference at chest height (1.3 m) and re-analyse.</span>
                </button>
              )}

              <button onClick={() => setShowDisclaimer((s) => !s)} className="mt-5 flex items-center gap-1.5 text-xs font-semibold text-forest-900/55 hover:text-forest-900">
                <Info className="h-3.5 w-3.5" /> Why is this a range? <ChevronDown className={`h-3.5 w-3.5 transition ${showDisclaimer ? 'rotate-180' : ''}`} />
              </button>
              {showDisclaimer && <p className="mt-2 rounded-xl bg-forest-900/5 p-3 text-xs leading-relaxed text-forest-900/70">{age.disclaimer}</p>}
            </div>
          </div>
        </Card>

        {/* ------------------------------------------------ INFO GRID */}
        <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          <Card title="About this tree" icon={Trees} className="md:col-span-2 xl:col-span-2" delay={0.24}>
            <p className="leading-relaxed text-forest-900/80">{info.description}</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {Object.entries(info.characteristics || {}).filter(([, v]) => v).map(([k, v]) => {
                const Icon = CHAR_ICONS[k] || Leaf
                return (
                  <div key={k} className="flex gap-3 rounded-2xl bg-cream-100/70 p-4">
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                    <div>
                      <p className="label-caps">{k.replace('_', ' ')}</p>
                      <p className="mt-1 text-sm leading-relaxed text-forest-900/80">{v}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>

          <Card title="Why we think so" icon={Search} delay={0.28}>
            <div className={`mb-4 rounded-2xl p-3 text-sm ${tone.soft}`}>
              <b>{id.confidence}% confidence.</b> {id.confidence_rationale}
            </div>
            <Bullets items={id.key_features} />
            <LookalikeChecks checks={id.lookalike_checks} chosen={id.scientific_name} />
          </Card>

          <Card title="Medicinal & traditional uses" icon={HeartPulse} accent="text-rose-500" delay={0.32}>
            <UsesList uses={info.medicinal_uses} />
            {info.toxicity_warning && (
              <p className="mt-4 flex gap-2.5 rounded-2xl bg-rose-50 p-3 text-sm text-rose-900"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />{info.toxicity_warning}</p>
            )}
            <p className="mt-4 text-xs leading-relaxed text-forest-900/50">{info.medical_disclaimer}</p>
          </Card>

          <Card title="Is it edible?" icon={Utensils} accent="text-amber-600" delay={0.31}>
            <Edibility data={info.edibility} />
          </Card>

          <Card title="Environmental benefits" icon={Sprout} delay={0.3}>
            <Bullets items={info.environmental_benefits} />
            {info.wildlife_value && (
              <p className="mt-4 flex gap-2.5 rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-900"><Bird className="mt-0.5 h-4 w-4 shrink-0" />{info.wildlife_value}</p>
            )}
          </Card>

          <Card title="Similar species to rule out" icon={Layers} delay={0.34}>
            {id.alternatives?.length ? (
              <ul className="space-y-3">
                {id.alternatives.map((a) => (
                  <li key={a.scientific_name || a.common_name} className="rounded-2xl bg-cream-100/70 p-4">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="font-bold">{a.common_name}</p>
                      <span className="text-xs font-bold text-forest-900/50">{a.confidence}%</span>
                    </div>
                    <p className="text-sm italic text-emerald-700">{a.scientific_name}</p>
                    {a.distinguishing_tip && <p className="mt-2 text-sm text-forest-900/70">{a.distinguishing_tip}</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-forest-900/50">No close look-alikes suggested.</p>}
          </Card>

          <Card title="Photo analysis" icon={Gauge} delay={0.36}>
            <div className="flex items-center justify-between text-sm"><span>Overall quality</span><b>{result.photo_quality_score}/100</b></div>
            <Meter value={result.photo_quality_score} className="mt-2" />
            <div className="mt-4 space-y-2 text-sm">
              {result.photos.map((p) => (
                <div key={p.index} className="flex items-center justify-between rounded-xl bg-cream-100/70 px-3 py-2">
                  <span>{PHOTO_LABELS[p.label]?.name}</span>
                  <span className="text-xs text-forest-900/60">sharpness {Math.round(p.quality.sharpness)} · light {Math.round(p.quality.brightness)}</span>
                </div>
              ))}
            </div>
            {result.photo_quality_issues?.length > 0 && <div className="mt-4"><Bullets items={result.photo_quality_issues} dot="bg-amber-500" /></div>}
            <p className="mt-4 text-xs text-forest-900/45">Model: {result.model}</p>
          </Card>

          {info.fun_fact && (
            <Card className="bg-gradient-to-br from-forest-900 to-forest-800 text-white md:col-span-2 xl:col-span-1 flex items-center" delay={0.38}>
              <div className="flex gap-4">
                <Lightbulb className="h-7 w-7 shrink-0 text-amber-300" />
                <div>
                  <p className="label-caps text-emerald-300/80">Did you know?</p>
                  <p className="mt-1.5 font-display text-xl leading-snug sm:text-2xl">{info.fun_fact}</p>
                </div>
              </div>
            </Card>
          )}
        </div>

        <p className="mt-10 text-center text-xs text-forest-900/45">
          AI-generated identification and estimates. For safety-critical decisions (felling, construction, medicinal use) consult a certified arborist or botanist.
        </p>
      </div>
    </div>
  )
}
