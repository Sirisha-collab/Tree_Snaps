import { History, Plus } from 'lucide-react'
import { Logo } from './Decor'

export default function AppHeader({ onHome, onOpenHistory, onNew }) {
  return (
    <header className="sticky top-0 z-30 border-b border-forest-900/5 bg-cream-50/75 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3 sm:px-8">
        <button onClick={onHome} className="flex items-center gap-2.5" aria-label="TreeSnap AI home">
          <Logo className="h-8 w-8" />
          <span className="font-display text-lg font-semibold tracking-tight text-forest-900">
            TreeSnap <span className="text-emerald-600">AI</span>
          </span>
        </button>
        <div className="flex items-center gap-2">
          {onNew && (
            <button onClick={onNew} className="btn-soft hidden sm:inline-flex">
              <Plus className="h-4 w-4" /> New scan
            </button>
          )}
          <button onClick={onOpenHistory} className="btn-soft">
            <History className="h-4 w-4" /> <span className="hidden sm:inline">History</span>
          </button>
        </div>
      </div>
    </header>
  )
}
