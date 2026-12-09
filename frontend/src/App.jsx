import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, X } from 'lucide-react'
import Landing from './components/Landing'
import AppHeader from './components/AppHeader'
import Analyzing from './components/Analyzing'
import Results from './components/Results'
import CameraModal from './components/CameraModal'
import HistoryDrawer from './components/HistoryDrawer'
import { analyzeTree, apiUrl, downloadReport, getAnalysis, photosFromResult, reanalyze } from './lib/api'
import { MAX_PHOTOS } from './lib/constants'

const DEFAULT_ORDER = ['whole_tree', 'leaves', 'bark', 'roots', 'trunk', 'flowers', 'fruit']
const MAX_MB = 15

// Built-in helpers, so this file doesn't depend on lib/uid.js or a newer lib/api.js.
// crypto.randomUUID() is missing on plain-http pages (e.g. an iPhone opening http://<PC-IP>:5173).
const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(onClose, toast.type === 'error' ? 7000 : 3500)
    return () => clearTimeout(t)
  }, [toast, onClose])
  if (!toast) return null
  const err = toast.type === 'error'
  return (
    <div className="fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-[60] flex justify-center px-4">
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
  const [result, setResult] = useState(null)
  const [camera, setCamera] = useState({ open: false, label: 'whole_tree' })
  const [historyOpen, setHistoryOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const [downloading, setDownloading] = useState(false)
  const [scanPhotos, setScanPhotos] = useState(null)
  const fileInput = useRef(null)
  // When adding photos to an existing result: the photos it already has, and the view the AI asked for.
  const appendBase = useRef(null)
  const appendLabel = useRef(null)

  const notify = useCallback((msg, type = 'info') => setToast({ msg, type, at: Date.now() }), [])
  const closeToast = useCallback(() => setToast(null), [])

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [view])

  // ------------------------------------------------------------ photos -> straight to analysis
  const toPhotos = (files, existing, firstLabel) => {
    const valid = []
    for (const f of files) {
      if (!f.type.startsWith('image/') && !/\.(heic|heif)$/i.test(f.name)) { notify(`${f.name} is not an image.`, 'error'); continue }
      if (f.size > MAX_MB * 1024 * 1024) { notify(`${f.name} is larger than ${MAX_MB} MB.`, 'error'); continue }
      valid.push(f)
    }
    if (valid.length > MAX_PHOTOS) notify(`Only the first ${MAX_PHOTOS} photos are used.`, 'error')
    const used = new Set(existing.map((p) => p.label))
    return valid.slice(0, MAX_PHOTOS).map((file, i) => {
      const lbl = (i === 0 && firstLabel && !used.has(firstLabel) ? firstLabel : null)
        || DEFAULT_ORDER.find((l) => !used.has(l)) || 'other'
      used.add(lbl)
      return { id: uid(), file, preview: URL.createObjectURL(file), label: lbl }
    })
  }

  const runAnalysis = async (list) => {
    setPhotos(list)
    setView('analyzing')
    try {
      const [data] = await Promise.all([analyzeTree({ photos: list }), new Promise((r) => setTimeout(r, 1800))])
      setResult(data)
      setView('result')
    } catch (e) {
      notify(e.message, 'error')
      setView(result ? 'result' : 'home')
    }
  }

  const handleFiles = async (files, label) => {
    if (appendBase.current) {
      // "Add photos" on a result: keep the earlier photos, add the new ones, re-analyse.
      const basePromise = appendBase.current
      appendBase.current = null
      let base = []
      try { base = await basePromise } catch { notify('Could not reload the earlier photos; using only the new ones.', 'error') }
      const added = toPhotos(files, base, appendLabel.current)
      if (!added.length) return
      const keep = base.slice(0, Math.max(0, MAX_PHOTOS - added.length))
      return runAnalysis([...keep, ...added])
    }
    const list = toPhotos(files, [], label)
    if (!list.length) return
    photos.forEach((p) => URL.revokeObjectURL(p.preview))
    setResult(null)
    runAnalysis(list)
  }

  const openUpload = () => { appendBase.current = null; fileInput.current?.click() }

  // Opens the picker synchronously (iPhone Safari needs that), while earlier photos load in the background.
  const addPhotosTo = (res) => {
    appendBase.current = photos.length ? Promise.resolve(photos) : photosFromResult(res)
    appendLabel.current = res.requested_views?.[0]?.view || 'leaves'
    fileInput.current?.click()
  }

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
    try { await downloadReport(result); notify(isIOS() ? 'Report opened. Tap Share to save it to Files or send it.' : 'PDF report downloaded.') } catch (e) { notify(e.message, 'error') } finally { setDownloading(false) }
  }

  const goHome = () => {
    photos.forEach((p) => URL.revokeObjectURL(p.preview))
    setPhotos([])
    setResult(null)
    setView('home')
  }

  // ------------------------------------------------------------ render
  return (
    <>
      {view === 'home' && (
        <Landing onTakePhoto={() => setCamera({ open: true, label: 'whole_tree' })} onUpload={openUpload}
          onDropFiles={(f) => handleFiles(f)} />
      )}

      {view === 'result' && result && (
        <div className="min-h-[100svh] bg-gradient-to-b from-cream-50 via-cream-50 to-cream-100">
          <AppHeader onHome={goHome} onOpenHistory={() => setHistoryOpen(true)} onNew={goHome} />
          <Results result={result} onAddPhotos={addPhotosTo} onNew={goHome} onDownload={download} downloading={downloading} onCorrect={correct} />
        </div>
      )}

      {view === 'analyzing' && <Analyzing photos={scanPhotos || photos} />}

      <CameraModal open={camera.open} label={camera.label}
        onClose={() => setCamera((c) => ({ ...c, open: false }))}
        onCapture={(files) => { setCamera((c) => ({ ...c, open: false })); handleFiles(files, camera.label) }} />

      <HistoryDrawer open={historyOpen} onClose={() => setHistoryOpen(false)} onSelect={openFromHistory} />

      <input ref={fileInput} type="file" accept="image/*,.heic,.heif" multiple className="hidden"
        onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; if (f.length) handleFiles(f) }} />

      <Toast toast={toast} onClose={closeToast} />
    </>
  )
}