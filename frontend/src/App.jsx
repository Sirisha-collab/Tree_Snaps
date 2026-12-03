import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, X } from 'lucide-react'
import Landing from './components/Landing'
import AppHeader from './components/AppHeader'
import Composer from './components/Composer'
import Analyzing from './components/Analyzing'
import Results from './components/Results'
import CameraModal from './components/CameraModal'
import HistoryDrawer from './components/HistoryDrawer'
import { analyzeTree, apiUrl, downloadReport, getAnalysis, getHealth, photosFromResult, reanalyze } from './lib/api'
import { MAX_PHOTOS } from './lib/constants'

const DEFAULT_ORDER = ['whole_tree', 'leaves', 'bark', 'roots', 'trunk', 'flowers', 'fruit']
const MAX_MB = 15

function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(onClose, toast.type === 'error' ? 7000 : 3500)
    return () => clearTimeout(t)
  }, [toast, onClose])
  if (!toast) return null
  const err = toast.type === 'error'
  return (
    <div className="fixed inset-x-0 bottom-5 z-[60] flex justify-center px-4">
      <div role="status" className={`flex max-w-lg animate-fade-up items-start gap-3 rounded-2xl px-5 py-4 text-sm font-medium shadow-2xl ${err ? 'bg-rose-950 text-rose-50' : 'bg-forest-900 text-emerald-50'}`}>
        {err ? <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" /> : <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />}
        <span className="flex-1">{toast.msg}</span>
        <button onClick={onClose} aria-label="Dismiss"><X className="h-4 w-4 opacity-70" /></button>
      </div>
    </div>
  )
}

export default function App() {
  const [view, setView] = useState('home')
  const [photos, setPhotos] = useState([])
  const [options, setOptions] = useState({ circumference: '', region: '', speciesHint: '' })
  const [result, setResult] = useState(null)
  const [requested, setRequested] = useState([])
  const [camera, setCamera] = useState({ open: false, label: 'whole_tree' })
  const [historyOpen, setHistoryOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const [health, setHealth] = useState(null)
  const [downloading, setDownloading] = useState(false)
  const fileInput = useRef(null)
  const pendingLabel = useRef(null)

  const notify = useCallback((msg, type = 'info') => setToast({ msg, type, at: Date.now() }), [])
  const closeToast = useCallback(() => setToast(null), [])

  useEffect(() => { getHealth().then(setHealth).catch(() => setHealth(null)) }, [])
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [view])

  // ------------------------------------------------------------ photos
  const addFiles = useCallback((files, label) => {
    const valid = []
    for (const f of files) {
      if (!f.type.startsWith('image/')) { notify(`${f.name} is not an image.`, 'error'); continue }
      if (f.size > MAX_MB * 1024 * 1024) { notify(`${f.name} is larger than ${MAX_MB} MB.`, 'error'); continue }
      valid.push(f)
    }
    if (!valid.length) return
    setPhotos((current) => {
      const room = MAX_PHOTOS - current.length
      if (room <= 0) { notify(`Maximum ${MAX_PHOTOS} photos per scan. Remove one first.`, 'error'); return current }
      if (valid.length > room) notify(`Only ${room} more photo${room > 1 ? 's' : ''} can be added.`, 'error')
      const used = new Set(current.map((p) => p.label))
      const added = valid.slice(0, room).map((file, i) => {
        let lbl = i === 0 && label ? label : DEFAULT_ORDER.find((l) => !used.has(l)) || 'other'
        used.add(lbl)
        return { id: crypto.randomUUID(), file, preview: URL.createObjectURL(file), label: lbl }
      })
      return [...current, ...added]
    })
    setView('compose')
  }, [notify])

  const openCamera = (label = null) => {
    const used = new Set(photos.map((p) => p.label))
    setCamera({ open: true, label: label || DEFAULT_ORDER.find((l) => !used.has(l)) || 'other' })
  }
  const openUpload = (label = null, files = null) => {
    if (files) { addFiles(files, label); return }
    pendingLabel.current = label
    fileInput.current?.click()
  }

  const reset = () => {
    photos.forEach((p) => URL.revokeObjectURL(p.preview))
    setPhotos([])
    setOptions({ circumference: '', region: '', speciesHint: '' })
    setResult(null)
    setRequested([])
  }

  // ------------------------------------------------------------ analysis
  const analyze = async () => {
    if (!photos.length) return
    const circ = parseFloat(options.circumference)
    if (options.circumference && (!Number.isFinite(circ) || circ < 5 || circ > 3000)) {
      notify('Circumference should be between 5 and 3000 cm.', 'error'); return
    }
    setView('analyzing')
    try {
      const minWait = new Promise((r) => setTimeout(r, 1800)) // let the animation breathe
      const [data] = await Promise.all([
        analyzeTree({ photos, circumference: Number.isFinite(circ) ? circ : null, region: options.region.trim(), speciesHint: options.speciesHint.trim() }),
        minWait,
      ])
      setResult(data)
      setRequested([])
      setView('result')
    } catch (e) {
      notify(e.message, 'error')
      setView('compose')
    }
  }

  const addPhotosTo = async (res) => {
    try {
      if (!photos.length) setPhotos(await photosFromResult(res))
    } catch {
      notify('Could not reload the original photos; please add them again.', 'error')
    }
    setOptions({ circumference: res.inputs?.circumference_cm ?? '', region: res.inputs?.region ?? '', speciesHint: res.inputs?.species_hint ?? '' })
    setRequested(res.requested_views || [])
    setView('compose')
  }

  const [scanPhotos, setScanPhotos] = useState(null)
  const correct = async (hint) => {
    const previous = result
    setScanPhotos(previous.photos.map((p) => ({ id: `${previous.id}-${p.index}`, preview: apiUrl(p.url) })))
    setView('analyzing')
    try {
      const [data] = await Promise.all([reanalyze(previous.id, hint), new Promise((r) => setTimeout(r, 1500))])
      setResult(data)
      setView('result')
      const changed = data.identification.scientific_name !== previous.identification.scientific_name
      notify(changed ? `Updated: ${data.identification.common_name}` : 'The AI re-checked it. See "Why we think so" for details.')
    } catch (e) {
      notify(e.message, 'error')
      setView('result')
    } finally {
      setScanPhotos(null)
    }
  }

  const openFromHistory = async (id) => {
    try {
      const data = await getAnalysis(id)
      photos.forEach((p) => URL.revokeObjectURL(p.preview))
      setPhotos([])
      setResult(data)
      setHistoryOpen(false)
      setView('result')
    } catch (e) {
      notify(e.message, 'error')
    }
  }

  const download = async () => {
    setDownloading(true)
    try { await downloadReport(result); notify('PDF report downloaded.') } catch (e) { notify(e.message, 'error') } finally { setDownloading(false) }
  }

  // ------------------------------------------------------------ render
  const goHome = () => { reset(); setView('home') }

  return (
    <>
      {view === 'home' && (
        <Landing health={health} onTakePhoto={() => openCamera('whole_tree')} onUpload={() => openUpload()}
          onDropFiles={(f) => addFiles(f)} onOpenHistory={() => setHistoryOpen(true)} />
      )}

      {(view === 'compose' || view === 'result') && (
        <div className="min-h-[100svh] bg-gradient-to-b from-cream-50 via-cream-50 to-cream-100">
          <AppHeader onHome={goHome} onOpenHistory={() => setHistoryOpen(true)} onNew={view === 'result' ? goHome : null} />
          {view === 'compose' && (
            <Composer photos={photos} setPhotos={setPhotos} options={options} setOptions={setOptions}
              onTakePhoto={openCamera} onUpload={openUpload} onAnalyze={analyze} requested={requested} />
          )}
          {view === 'result' && result && (
            <Results result={result} onAddPhotos={addPhotosTo} onNew={goHome} onDownload={download} downloading={downloading} onCorrect={correct} />
          )}
        </div>
      )}

      {view === 'analyzing' && <Analyzing photos={scanPhotos || photos} />}

      <CameraModal open={camera.open} label={camera.label}
        onClose={() => setCamera((c) => ({ ...c, open: false }))}
        onCapture={(files) => { setCamera((c) => ({ ...c, open: false })); addFiles(files, camera.label) }} />

      <HistoryDrawer open={historyOpen} onClose={() => setHistoryOpen(false)} onSelect={openFromHistory} />

      <input ref={fileInput} type="file" accept="image/*" multiple className="hidden"
        onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; addFiles(f, pendingLabel.current) }} />

      <Toast toast={toast} onClose={closeToast} />
    </>
  )
}
