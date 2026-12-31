import { BadgeCheck, Camera, Download, Hourglass, Leaf, Loader2, RotateCcw, ScanEye, TriangleAlert } from 'lucide-react'
import { apiUrl } from '../lib/api'

/** Simple result: photo, tree name, approximate age and short uses. */
export default function Results({ result, onAddPhotos, onNew, onDownload, downloading, onCorrect }) {
  const id = result.identification
  const s = result.summary || {}
  const name = s.name || id.common_name
  const also = s.also_called || id.other_common_names || []
  const age = result.age || {}
  const years = age.approx_years ?? Math.round(((age.min_years || 0) + (age.max_years || 0)) / 2)
  const uses = (s.uses?.length ? s.uses : (result.tree_info?.medicinal_uses || []).map((u) => (typeof u === 'string' ? u : u.use))).slice(0, 5)
  const photo = result.photos?.[0]
  const auth = result.authenticity || { status: 'real' }
  const fake = auth.status === 'artificial'
  const maybeFake = auth.status === 'possibly_artificial'
  const fakeSigns = [...(auth.signs || []), ...(auth.opencv_reasons || [])].filter((v, i, a) => a.indexOf(v) === i).slice(0, 5)

  const actions = (
    <div className="flex flex-wrap gap-3 pt-2">
      <button onClick={onDownload} disabled={downloading} className="btn-primary flex-1 whitespace-nowrap px-5 py-3.5">
        {downloading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Download className="h-5 w-5" />} Download PDF
      </button>
      <button onClick={onNew} className="btn-soft flex-1 whitespace-nowrap px-5 py-3.5"><RotateCcw className="h-4 w-4" /> New scan</button>
    </div>
  )

  if (fake) {
    return (
      <div className="mx-auto max-w-2xl px-5 pt-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:pt-10">
        <div className="overflow-hidden rounded-[2rem] bg-white shadow-xl shadow-forest-900/10 ring-1 ring-forest-900/5 animate-fade-up">
          {photo && <img src={apiUrl(photo.url)} alt="Scanned plant" className="aspect-[4/3] w-full object-cover" />}
          <div className="space-y-6 p-6 sm:p-8">
            <div>
              <span className="chip bg-rose-100 text-rose-800"><TriangleAlert className="h-3.5 w-3.5" /> Artificial tree</span>
              <h1 className="mt-3 font-display text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">Not a real tree</h1>
              <p className="mt-2 text-lg text-forest-900/75">{s.sentence || 'This looks like an artificial (plastic) tree.'}</p>
            </div>
            {fakeSigns.length > 0 && (
              <div>
                <p className="label-caps mb-3">Why we think it's artificial</p>
                <ul className="space-y-2.5">
                  {fakeSigns.map((r) => (
                    <li key={r} className="flex items-start gap-3 text-[17px] text-forest-900/85">
                      <TriangleAlert className="mt-1 h-4 w-4 shrink-0 text-rose-500" />{r}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex flex-col gap-3 rounded-2xl bg-cream-100 p-4 text-sm text-forest-900/75 sm:flex-row sm:items-center">
              <p className="flex-1">Is it actually real? Add a close-up photo of a few leaves and we'll check again.</p>
              <button onClick={() => onAddPhotos(result)} className="btn-soft py-2"><Camera className="h-4 w-4" /> Add leaf photo</button>
            </div>
            {actions}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-5 pt-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:pt-10">
      <div className="overflow-hidden rounded-[2rem] bg-white shadow-xl shadow-forest-900/10 ring-1 ring-forest-900/5 animate-fade-up">
        {photo && <img src={apiUrl(photo.url)} alt={name} className="aspect-[4/3] w-full object-cover" />}

        <div className="space-y-6 p-6 sm:p-8">
          {/* Name */}
          <div>
            <div className="flex items-center gap-2">
              <p className="label-caps text-emerald-700">Tree</p>
              {auth.status === 'real' && result.authenticity && <span className="chip bg-emerald-50 py-0.5 text-emerald-700"><BadgeCheck className="h-3.5 w-3.5" /> Real tree</span>}
            </div>
            <h1 className="mt-1 font-display text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">{name}</h1>
            {also.length > 0 && <p className="mt-2 text-forest-900/65">Also called {also.join(', ')}</p>}
            <p className="mt-1 text-sm italic text-emerald-700">{id.scientific_name}</p>
          </div>

          {maybeFake && (
            <div className="flex flex-col gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200 sm:flex-row sm:items-center">
              <p className="flex-1"><b>Might be artificial (plastic).</b> {fakeSigns[0] ? `${fakeSigns[0]}. ` : ''}A close-up of the leaves helps us check.</p>
              <button onClick={() => onAddPhotos(result)} className="btn-soft py-2"><Camera className="h-4 w-4" /> Add leaf photo</button>
            </div>
          )}

          {/* Not sure? one small line */}
          {s.unsure && (
            <div className="flex flex-col gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200 sm:flex-row sm:items-center">
              <p className="flex-1">{s.alternative ? `Not fully sure, it could also be a ${s.alternative}.` : 'Not fully sure.'} A close-up of the leaves helps.</p>
              <div className="flex gap-2">
                {s.alternative && onCorrect && (
                  <button onClick={() => onCorrect(s.alternative.replace(/ tree$/i, ''))} className="btn-soft py-2">
                    <ScanEye className="h-4 w-4" /> Check
                  </button>
                )}
                <button onClick={() => onAddPhotos(result)} className="btn-soft py-2"><Camera className="h-4 w-4" /> Add photo</button>
              </div>
            </div>
          )}

          {/* Age */}
          <div className="flex items-center gap-4 rounded-2xl bg-cream-100 p-5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-amber-100 text-bark-700"><Hourglass className="h-6 w-6" /></span>
            <div>
              <p className="label-caps">Age</p>
              <p className="font-display text-2xl font-semibold text-bark-700 sm:text-3xl">About {years} years old</p>
            </div>
          </div>

          {/* Uses */}
          {uses.length > 0 && (
            <div>
              <p className="label-caps mb-3">Uses</p>
              <ul className="space-y-2.5">
                {uses.map((u) => (
                  <li key={u} className="flex items-start gap-3 text-[17px] text-forest-900/85">
                    <Leaf className="mt-1 h-4 w-4 shrink-0 text-emerald-600" />{u}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {actions}
        </div>
      </div>
      <p className="mt-5 text-center text-xs text-forest-900/45">Age is an estimate from the photo.</p>
    </div>
  )
}
