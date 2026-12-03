import { useState } from 'react'
import { Camera, ImageUp, X, Ruler, MapPin, Sparkles, Lightbulb, Leaf, Trees, Layers, Network, PencilLine } from 'lucide-react'
import { MAX_PHOTOS, PHOTO_LABELS } from '../lib/constants'

const LABEL_ORDER = ['whole_tree', 'leaves', 'bark', 'trunk', 'roots', 'flowers', 'fruit', 'other']
const SUGGESTED = ['whole_tree', 'leaves', 'bark']
const SLOT_ICON = { whole_tree: Trees, leaves: Leaf, bark: Layers, roots: Network }

export default function Composer({
  photos, setPhotos, options, setOptions, onTakePhoto, onUpload, onAnalyze, requested = [], busy,
}) {
  const [dragging, setDragging] = useState(false)
  const free = MAX_PHOTOS - photos.length
  const used = new Set(photos.map((p) => p.label))
  const wanted = requested.map((r) => r.view)
  const nextSuggestions = [...wanted, ...SUGGESTED].filter((v, i, a) => a.indexOf(v) === i && !used.has(v)).slice(0, free)

  const update = (id, patch) => setPhotos((ps) => ps.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  const remove = (id) => setPhotos((ps) => {
    const p = ps.find((x) => x.id === id)
    if (p) URL.revokeObjectURL(p.preview)
    return ps.filter((x) => x.id !== id)
  })

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8"
      onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault(); setDragging(false)
        const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'))
        if (files.length) onUpload(null, files)
      }}>
      <div className="animate-fade-up">
        <p className="label-caps text-emerald-700">Step 1 of 2</p>
        <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight sm:text-5xl">Review your photos</h1>
        <p className="mt-3 max-w-2xl text-forest-900/70">
          One clear photo can work, but a whole-tree shot plus close-ups of <b>leaves</b> and <b>bark</b> gives
          the most reliable identification. Tag each photo so the AI knows what it is looking at.
        </p>
      </div>

      {wanted.length > 0 && (
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900 animate-fade-up">
          <Lightbulb className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="text-sm">
            <p className="font-bold">The AI asked for more detail</p>
            <p className="mt-0.5">{requested.map((r) => r.label).join(' · ')}. {free === 0 && 'Remove a photo to make room (max 3 per scan).'}</p>
          </div>
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        {/* photos */}
        <div className={`grid gap-5 rounded-3xl transition sm:grid-cols-2 xl:grid-cols-3 ${dragging ? 'ring-4 ring-emerald-400/40 ring-offset-8 ring-offset-cream-50' : ''}`}>
          {photos.map((p, i) => (
            <figure key={p.id} className="glass-light group relative overflow-hidden rounded-3xl p-2 animate-fade-up" style={{ animationDelay: `${i * 0.06}s` }}>
              <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-forest-900/10">
                <img src={p.preview} alt={`Photo ${i + 1}`} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                <button onClick={() => remove(p.id)} aria-label="Remove photo"
                  className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-rose-600">
                  <X className="h-4 w-4" />
                </button>
                <span className="absolute left-3 top-3 chip bg-white/90 text-forest-900">Photo {i + 1}</span>
              </div>
              <figcaption className="p-2 pt-3">
                <label className="label-caps" htmlFor={`lbl-${p.id}`}>This photo shows</label>
                <select id={`lbl-${p.id}`} value={p.label} onChange={(e) => update(p.id, { label: e.target.value })} className="input mt-1.5 cursor-pointer py-2.5">
                  {LABEL_ORDER.map((k) => <option key={k} value={k}>{PHOTO_LABELS[k].name}</option>)}
                </select>
              </figcaption>
            </figure>
          ))}

          {nextSuggestions.map((view) => {
            const Icon = SLOT_ICON[view] || Camera
            const isWanted = wanted.includes(view)
            return (
              <div key={view} className={`flex aspect-[4/5] flex-col items-center justify-center rounded-3xl border-2 border-dashed p-6 text-center transition sm:aspect-auto sm:min-h-[360px]
                ${isWanted ? 'border-amber-400 bg-amber-50/70' : 'border-forest-900/15 bg-white/40 hover:border-emerald-400 hover:bg-white/70'}`}>
                <span className={`grid h-14 w-14 place-items-center rounded-2xl ${isWanted ? 'bg-amber-400/20 text-amber-700' : 'bg-emerald-500/10 text-emerald-700'}`}>
                  <Icon className="h-7 w-7" />
                </span>
                <p className="mt-4 font-bold">Add {PHOTO_LABELS[view].name.toLowerCase()}</p>
                <p className="mt-1 text-sm text-forest-900/60">{PHOTO_LABELS[view].tip}</p>
                <div className="mt-5 flex gap-2">
                  <button onClick={() => onTakePhoto(view)} className="btn-soft"><Camera className="h-4 w-4" /> Camera</button>
                  <button onClick={() => onUpload(view)} className="btn-soft"><ImageUp className="h-4 w-4" /> Upload</button>
                </div>
              </div>
            )
          })}
        </div>

        {/* options */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="glass-light rounded-3xl p-6 animate-fade-up" style={{ animationDelay: '.1s' }}>
            <p className="label-caps text-emerald-700">Step 2 · Optional details</p>
            <div className="mt-5 space-y-5">
              <div>
                <label htmlFor="circ" className="flex items-center gap-2 text-sm font-bold"><Ruler className="h-4 w-4 text-emerald-600" /> Trunk circumference (cm)</label>
                <input id="circ" type="number" min="5" max="3000" inputMode="decimal" placeholder="e.g. 180" className="input mt-2"
                  value={options.circumference} onChange={(e) => setOptions((o) => ({ ...o, circumference: e.target.value }))} />
                <p className="mt-1.5 text-xs leading-relaxed text-forest-900/55">Wrap a tape around the trunk at chest height (1.3 m). This greatly improves the age estimate.</p>
              </div>
              <div>
                <label htmlFor="region" className="flex items-center gap-2 text-sm font-bold"><MapPin className="h-4 w-4 text-emerald-600" /> Location / region</label>
                <input id="region" type="text" maxLength={80} placeholder="e.g. Pune, India" className="input mt-2"
                  value={options.region} onChange={(e) => setOptions((o) => ({ ...o, region: e.target.value }))} />
                <p className="mt-1.5 text-xs text-forest-900/55">Helps narrow down regionally plausible species.</p>
              </div>
              <div>
                <label htmlFor="hint" className="flex items-center gap-2 text-sm font-bold"><PencilLine className="h-4 w-4 text-emerald-600" /> I think it's… <span className="font-medium text-forest-900/40">(optional)</span></label>
                <input id="hint" type="text" maxLength={60} placeholder="e.g. Peepal, Neem, Mango" className="input mt-2"
                  value={options.speciesHint} onChange={(e) => setOptions((o) => ({ ...o, speciesHint: e.target.value }))} />
                <p className="mt-1.5 text-xs text-forest-900/55">The AI checks your guess against the photo and tells you if a feature doesn't match.</p>
              </div>
            </div>

            <button onClick={onAnalyze} disabled={!photos.length || busy} className="btn-primary mt-7 w-full py-4 text-lg">
              <Sparkles className="h-5 w-5" /> Identify tree
            </button>
            <p className="mt-3 text-center text-xs text-forest-900/50">{photos.length}/{MAX_PHOTOS} photos · usually takes 3–10 seconds</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
