import { useState } from 'react'
import {
  Camera, ImageUp, ScanSearch, Hourglass, Leaf as LeafIcon, ShieldCheck, FileDown, Sparkles,
  History, Microscope, Ruler, TreeDeciduous, ArrowRight, Info,
} from 'lucide-react'
import { HERO_IMAGE } from '../lib/constants'
import { ForestBackdrop, FloatingLeaves, Logo } from './Decor'

function StatusPill({ health }) {
  if (!health) return null
  const ok = health.groq_configured
  return (
    <span className={`chip hidden sm:inline-flex ${ok ? 'bg-emerald-400/15 text-emerald-100' : 'bg-amber-400/20 text-amber-100'} ring-1 ring-white/15 backdrop-blur`}>
      <span className={`h-2 w-2 rounded-full ${ok ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]' : 'bg-amber-400'}`} />
      {ok ? 'AI online' : 'Add GROQ_API_KEY'} · {health.storage === 'redis' ? 'Redis' : 'Memory cache'}
    </span>
  )
}

function ExampleCard() {
  return (
    <div className="glass relative hidden w-[340px] rotate-2 rounded-3xl p-5 text-white lg:block animate-fade-up" style={{ animationDelay: '.35s' }}>
      <div className="absolute -top-3 left-5 chip bg-white text-forest-900 shadow">
        <Sparkles className="h-3.5 w-3.5 text-emerald-600" /> Example result
      </div>
      <div className="mt-2 flex items-center gap-4">
        <div className="relative grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400/40 to-emerald-800/60">
          <TreeDeciduous className="h-8 w-8" />
        </div>
        <div>
          <p className="font-display text-2xl leading-tight">Indian Banyan</p>
          <p className="text-sm italic text-emerald-100/80">Ficus benghalensis</p>
        </div>
      </div>
      <div className="mt-5 space-y-3 text-sm">
        <div>
          <div className="mb-1 flex justify-between text-emerald-50/80"><span>Confidence</span><span className="font-bold text-white">86%</span></div>
          <div className="h-2 rounded-full bg-white/15"><div className="h-2 w-[86%] origin-left animate-grow rounded-full bg-gradient-to-r from-emerald-300 to-emerald-500" /></div>
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-black/20 px-4 py-3">
          <span className="text-emerald-50/80">Estimated age</span>
          <span className="font-display text-xl text-amber-200">80–160 yrs</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {['Moraceae', 'Evergreen', 'Lifespan 200–500+ yrs'].map((t) => (
            <span key={t} className="chip bg-white/10 text-emerald-50 ring-1 ring-white/10">{t}</span>
          ))}
        </div>
      </div>
    </div>
  )
}

const FEATURES = [
  { icon: ScanSearch, title: 'Species identification', text: 'Common name, scientific name, family, genus and species, plus look-alikes to rule out.' },
  { icon: Hourglass, title: 'Honest age ranges', text: 'Trunk girth, bark maturity and branching combine into a cautious range. We never give an exact age.' },
  { icon: ShieldCheck, title: 'Confidence you can trust', text: 'The AI score is checked against measured photo sharpness, light and detail.' },
  { icon: LeafIcon, title: 'Rich tree profile', text: 'Lifespan, height, leaves, bark, fruit, medicinal uses and environmental benefits.' },
  { icon: Ruler, title: 'Measure for precision', text: 'Add the trunk circumference and age is calculated with the arborist growth-factor method.' },
  { icon: FileDown, title: 'PDF field report', text: 'Download a polished report with the photo, identification, age and tree profile.' },
]

export default function Landing({ onTakePhoto, onUpload, onOpenHistory, onDropFiles, health }) {
  const [imgOk, setImgOk] = useState(true)
  const [dragging, setDragging] = useState(false)

  const dropProps = {
    onDragOver: (e) => { e.preventDefault(); setDragging(true) },
    onDragLeave: () => setDragging(false),
    onDrop: (e) => {
      e.preventDefault(); setDragging(false)
      const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'))
      if (files.length) onDropFiles(files)
    },
  }

  return (
    <div>
      {/* ---------------- HERO ---------------- */}
      <section className="grain relative flex min-h-[100svh] flex-col overflow-hidden bg-forest-950 text-white" {...dropProps}>
        <ForestBackdrop className="absolute inset-0 h-full w-full" />
        {imgOk && (
          <img
            src={HERO_IMAGE}
            alt=""
            onError={() => setImgOk(false)}
            className="absolute inset-0 h-full w-full scale-105 object-cover opacity-0 transition-opacity duration-[1500ms]"
            onLoad={(e) => e.currentTarget.classList.replace('opacity-0', 'opacity-100')}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-forest-950/70 via-forest-900/45 to-forest-950/95" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_40%,rgba(16,185,129,.25),transparent_55%)]" />
        <FloatingLeaves />

        {/* nav */}
        <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="font-display text-xl font-semibold tracking-tight">TreeSnap <span className="text-emerald-300">AI</span></span>
          </div>
          <div className="flex items-center gap-3">
            <StatusPill health={health} />
            <button onClick={onOpenHistory} className="chip bg-white/10 py-2 text-sm text-white ring-1 ring-white/20 backdrop-blur transition hover:bg-white/20">
              <History className="h-4 w-4" /> History
            </button>
          </div>
        </header>

        {/* content */}
        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 items-center gap-10 px-5 pb-16 pt-6 sm:px-8">
          <div className="max-w-2xl">
            <span className="chip animate-fade-up bg-emerald-400/15 text-emerald-100 ring-1 ring-emerald-300/30 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" /> AI tree identification · Free & open source
            </span>
            <h1 className="mt-6 animate-fade-up font-display text-5xl leading-[1.02] font-semibold tracking-tight text-balance sm:text-7xl" style={{ animationDelay: '.08s' }}>
              Know every tree
              <br />
              <span className="bg-gradient-to-r from-emerald-200 via-lime-200 to-amber-100 bg-clip-text text-transparent italic">you meet.</span>
            </h1>
            <p className="mt-6 max-w-xl animate-fade-up text-lg leading-relaxed text-emerald-50/85 sm:text-xl" style={{ animationDelay: '.16s' }}>
              Snap a photo and TreeSnap AI tells you the species, family and an estimated age range,
              along with lifespan, uses and ecological value.
            </p>

            <div className="mt-10 grid animate-fade-up gap-4 sm:grid-cols-2 sm:max-w-xl" style={{ animationDelay: '.24s' }}>
              <button onClick={onTakePhoto} className="btn-primary group h-20 text-lg">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/20 transition group-hover:scale-110">
                  <Camera className="h-6 w-6" />
                </span>
                Take Photo
              </button>
              <button onClick={onUpload} className="btn-ghost group h-20 text-lg">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/15 transition group-hover:scale-110">
                  <ImageUp className="h-6 w-6" />
                </span>
                Upload Photo
              </button>
            </div>
            <p className={`mt-4 text-sm transition ${dragging ? 'text-emerald-200' : 'text-emerald-50/60'}`}>
              {dragging ? 'Drop to analyse 🌿' : 'or drag & drop up to 3 photos: whole tree, leaves and bark work best'}
            </p>
          </div>
          <div className="ml-auto"><ExampleCard /></div>
        </div>

        <a href="#how" className="relative z-10 mx-auto mb-6 flex flex-col items-center gap-2 text-xs font-semibold uppercase tracking-[.2em] text-emerald-50/60 hover:text-white">
          How it works
          <span className="h-9 w-5 rounded-full border border-white/30 p-1"><span className="block h-2 w-full animate-bounce rounded-full bg-white/70" /></span>
        </a>
      </section>

      {/* ---------------- HOW IT WORKS ---------------- */}
      <section id="how" className="relative mx-auto max-w-7xl px-5 py-24 sm:px-8">
        <p className="label-caps text-emerald-700">How it works</p>
        <h2 className="mt-3 max-w-2xl font-display text-4xl font-semibold tracking-tight sm:text-5xl">Three steps from bark to botany.</h2>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {[
            { n: '01', icon: Camera, t: 'Capture', d: 'Photograph the whole tree, then a close-up of leaves and bark. Up to three photos per scan.' },
            { n: '02', icon: Microscope, t: 'Analyse', d: 'OpenCV checks sharpness, light and detail, then a Groq-hosted vision model reads the botanical features.' },
            { n: '03', icon: FileDown, t: 'Explore & export', d: 'See the species, age range and full profile, and download a PDF report.' },
          ].map((s, i) => (
            <div key={s.n} className="glass-light group relative overflow-hidden rounded-3xl p-7 transition duration-500 hover:-translate-y-1">
              <span className="absolute -right-3 -top-6 font-display text-[110px] leading-none font-bold text-emerald-900/[.05]">{s.n}</span>
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-900 text-emerald-300 transition group-hover:rotate-6">
                <s.icon className="h-6 w-6" />
              </div>
              <h3 className="mt-6 text-xl font-bold">{s.t}</h3>
              <p className="mt-2 leading-relaxed text-forest-900/70">{s.d}</p>
              {i < 2 && <ArrowRight className="absolute right-6 bottom-7 hidden h-5 w-5 text-emerald-600/40 md:block" />}
            </div>
          ))}
        </div>
      </section>

      {/* ---------------- FEATURES ---------------- */}
      <section className="relative overflow-hidden bg-forest-900 py-24 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_0%,rgba(52,211,153,.18),transparent_45%),radial-gradient(circle_at_0%_100%,rgba(180,120,60,.18),transparent_40%)]" />
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
          <p className="label-caps text-emerald-300/80">Features</p>
          <h2 className="mt-3 max-w-2xl font-display text-4xl font-semibold tracking-tight sm:text-5xl">A field guide in your pocket.</h2>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="glass rounded-3xl p-6 transition duration-500 hover:-translate-y-1 hover:bg-white/15">
                <f.icon className="h-7 w-7 text-emerald-300" />
                <h3 className="mt-5 text-lg font-bold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-emerald-50/70">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- SCIENCE NOTE ---------------- */}
      <section className="mx-auto max-w-7xl px-5 py-24 sm:px-8">
        <div className="grid items-center gap-10 rounded-[2rem] bg-gradient-to-br from-cream-100 to-cream-200 p-8 sm:p-12 lg:grid-cols-[1fr_auto]">
          <div>
            <span className="chip bg-bark-700/10 text-bark-700"><Info className="h-3.5 w-3.5" /> Why a range, not a number?</span>
            <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight sm:text-4xl">A photo can't count tree rings.</h2>
            <p className="mt-4 max-w-2xl leading-relaxed text-forest-900/75">
              Two trees of the same size can differ in age by decades depending on soil, water and competition.
              Only an increment core or planting records give an exact age. TreeSnap gives a cautious range with a reliability score,
              and if you measure the trunk circumference at chest height it uses the arborist growth-factor method for a better estimate.
            </p>
          </div>
          <TreeRings />
        </div>
      </section>

      <footer className="border-t border-forest-900/10 py-10 text-center text-sm text-forest-900/60">
        <div className="flex items-center justify-center gap-2 font-semibold text-forest-900"><Logo className="h-6 w-6" /> TreeSnap AI</div>
        <p className="mt-2">Built with React, Tailwind, FastAPI, OpenCV, Redis & Groq. Estimates are for education, not professional arboricultural advice.</p>
      </footer>
    </div>
  )
}

function TreeRings() {
  return (
    <svg viewBox="0 0 200 200" className="mx-auto h-48 w-48 animate-sway" aria-hidden="true">
      <defs>
        <radialGradient id="wood" cx=".48" cy=".52" r=".55">
          <stop offset="0" stopColor="#f3d9a4" />
          <stop offset="1" stopColor="#c08a4c" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="96" fill="#6b4423" />
      <circle cx="100" cy="100" r="88" fill="url(#wood)" />
      {Array.from({ length: 12 }).map((_, i) => (
        <ellipse key={i} cx={98 + (i % 3)} cy={101 - (i % 2)} rx={8 + i * 6.6} ry={7.5 + i * 6.4}
          fill="none" stroke="#9a6a3a" strokeOpacity={0.35 + (i % 3) * 0.15} strokeWidth={i % 4 === 0 ? 1.6 : 0.9} />
      ))}
      <circle cx="98" cy="101" r="3" fill="#6b4423" />
    </svg>
  )
}
