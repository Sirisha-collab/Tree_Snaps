import { useState } from 'react'
import { Camera, ImageUp, Sparkles, TreeDeciduous } from 'lucide-react'
import { HERO_IMAGE } from '../lib/constants'
import { ForestBackdrop, FloatingLeaves, Logo } from './Decor'

function ExampleCard() {
  return (
    <div className="glass relative hidden w-[340px] rotate-2 rounded-3xl p-5 text-white lg:block animate-fade-up" style={{ animationDelay: '.35s' }}>
      <div className="absolute -top-3 left-5 chip bg-white text-forest-900 shadow">
        <Sparkles className="h-3.5 w-3.5 text-emerald-600" /> Example result
      </div>
      <div className="mt-2 flex items-center gap-4">
        <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400/40 to-emerald-800/60">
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

export default function Landing({ onTakePhoto, onUpload, onDropFiles }) {
  const [imgOk, setImgOk] = useState(true)
  const [dragging, setDragging] = useState(false)

  return (
    <section
      className="grain relative flex min-h-[100svh] flex-col overflow-hidden bg-forest-950 text-white"
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault(); setDragging(false)
        const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'))
        if (files.length) onDropFiles(files)
      }}
    >
      {/* same forest background */}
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

      {/* logo only */}
      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center gap-3 px-5 pb-5 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-8">
        <Logo />
        <span className="font-display text-xl font-semibold tracking-tight">TreeSnap <span className="text-emerald-300">AI</span></span>
      </header>

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 items-center gap-10 px-5 pb-16 sm:px-8">
        <div className="max-w-2xl">
          <h1 className="animate-fade-up font-display text-5xl leading-[1.02] font-semibold tracking-tight text-balance sm:text-7xl">
            Know every tree
            <br />
            <span className="bg-gradient-to-r from-emerald-200 via-lime-200 to-amber-100 bg-clip-text text-transparent italic">you meet.</span>
          </h1>
          <p className="mt-6 max-w-xl animate-fade-up text-lg leading-relaxed text-emerald-50/85 sm:text-xl" style={{ animationDelay: '.1s' }}>
            Snap a photo and TreeSnap AI tells you its name, estimated age and uses.
          </p>

          <div className="mt-10 grid animate-fade-up gap-4 sm:max-w-xl sm:grid-cols-2" style={{ animationDelay: '.2s' }}>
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
    </section>
  )
}