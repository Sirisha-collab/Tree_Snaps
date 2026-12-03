import { useEffect, useState } from 'react'
import { X, Trash2, Loader2, History, Database } from 'lucide-react'
import { apiUrl, deleteHistory, getHistory } from '../lib/api'
import { toneFor } from '../lib/constants'

export default function HistoryDrawer({ open, onClose, onSelect }) {
  const [items, setItems] = useState([])
  const [storage, setStorage] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setLoading(true)
    setError('')
    getHistory()
      .then((d) => { setItems(d.items); setStorage(d.storage) })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [open])

  const remove = async (id) => {
    setItems((xs) => xs.filter((x) => x.id !== id))
    try { await deleteHistory(id) } catch { /* non-critical */ }
  }

  return (
    <div className={`fixed inset-0 z-40 ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div onClick={onClose} className={`absolute inset-0 bg-forest-950/40 backdrop-blur-sm transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`} />
      <aside className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-cream-50 shadow-2xl transition-transform duration-500 ease-[cubic-bezier(.2,.7,.2,1)] ${open ? 'translate-x-0' : 'translate-x-full'}`}
        role="dialog" aria-label="Scan history">
        <div className="flex items-center justify-between border-b border-forest-900/10 p-5">
          <div>
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold"><History className="h-5 w-5 text-emerald-600" /> Recent scans</h2>
            {storage && <p className="mt-1 flex items-center gap-1.5 text-xs text-forest-900/50"><Database className="h-3 w-3" /> Stored in {storage === 'redis' ? 'Redis' : 'server memory'}</p>}
          </div>
          <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full hover:bg-forest-900/5" aria-label="Close history"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          {loading && <Loader2 className="mx-auto mt-10 h-8 w-8 animate-spin text-emerald-600" />}
          {error && <p className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
          {!loading && !error && !items.length && (
            <div className="mt-16 text-center text-forest-900/50">
              <p className="text-4xl">🌱</p>
              <p className="mt-3 font-semibold">No scans yet</p>
              <p className="text-sm">Your identified trees will appear here.</p>
            </div>
          )}
          <ul className="space-y-3">
            {items.map((it) => (
              <li key={it.id} className="group flex items-center gap-4 rounded-2xl bg-white p-3 ring-1 ring-forest-900/5 transition hover:-translate-y-0.5 hover:shadow-lg">
                <button onClick={() => onSelect(it.id)} className="flex min-w-0 flex-1 items-center gap-4 text-left">
                  <img src={apiUrl(it.thumb_url)} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" loading="lazy" />
                  <div className="min-w-0">
                    <p className="truncate font-bold">{it.common_name}</p>
                    <p className="truncate text-sm italic text-emerald-700">{it.scientific_name}</p>
                    <p className="mt-0.5 text-xs text-forest-900/50">
                      <span className={toneFor(it.confidence).text}>{it.confidence}%</span> · {it.age_display} · {new Date(it.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </button>
                <button onClick={() => remove(it.id)} className="grid h-9 w-9 place-items-center rounded-full text-forest-900/40 opacity-100 transition hover:bg-rose-50 hover:text-rose-600 sm:opacity-0 sm:group-hover:opacity-100" aria-label="Remove from history">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  )
}
