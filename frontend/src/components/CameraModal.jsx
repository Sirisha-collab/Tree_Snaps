import { useCallback, useEffect, useRef, useState } from 'react'
import { X, SwitchCamera, Camera, ImageUp, AlertTriangle, Loader2 } from 'lucide-react'
import { PHOTO_LABELS } from '../lib/constants'

/**
 * Live camera capture using getUserMedia. Works on localhost and HTTPS.
 * If the browser blocks the camera (e.g. plain-HTTP LAN address on a phone),
 * it falls back to the native camera via <input capture>.
 */
export default function CameraModal({ open, label = 'whole_tree', onCapture, onClose }) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const nativeInput = useRef(null)
  const [facing, setFacing] = useState('environment')
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  const [flash, setFlash] = useState(false)

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }, [])

  useEffect(() => {
    if (!open) return undefined
    let cancelled = false
    setReady(false)
    setError('')
    async function start() {
      stop()
      if (!navigator.mediaDevices?.getUserMedia) {
        setError(window.isSecureContext
          ? 'This browser does not support live camera access.'
          : 'Live camera needs HTTPS or localhost. Use your phone camera below instead.')
        return
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        })
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
        setReady(true)
      } catch (e) {
        setError(e?.name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow camera access in your browser settings, or use the option below.'
          : 'No camera found or it is in use by another app.')
      }
    }
    start()
    return () => { cancelled = true; stop() }
  }, [open, facing, stop])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const capture = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d').drawImage(video, 0, 0)
    setFlash(true)
    setTimeout(() => setFlash(false), 180)
    canvas.toBlob((blob) => {
      if (!blob) return
      const file = new File([blob], `treesnap-${Date.now()}.jpg`, { type: 'image/jpeg' })
      stop()
      onCapture([file])
    }, 'image/jpeg', 0.92)
  }

  if (!open) return null
  const info = PHOTO_LABELS[label] || PHOTO_LABELS.whole_tree

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white" role="dialog" aria-modal="true" aria-label="Take a photo">
      <div className="relative flex-1 overflow-hidden">
        <video ref={videoRef} playsInline muted autoPlay
          className={`h-full w-full object-cover transition-opacity duration-500 ${ready ? 'opacity-100' : 'opacity-0'} ${facing === 'user' ? '-scale-x-100' : ''}`} />

        {!ready && !error && (
          <div className="absolute inset-0 grid place-items-center">
            <Loader2 className="h-10 w-10 animate-spin text-emerald-300" />
          </div>
        )}

        {/* framing guide */}
        {ready && (
          <div className="pointer-events-none absolute inset-8 sm:inset-16">
            {['left-0 top-0 border-l-4 border-t-4 rounded-tl-3xl', 'right-0 top-0 border-r-4 border-t-4 rounded-tr-3xl',
              'left-0 bottom-0 border-l-4 border-b-4 rounded-bl-3xl', 'right-0 bottom-0 border-r-4 border-b-4 rounded-br-3xl'].map((c) => (
              <span key={c} className={`absolute h-12 w-12 border-emerald-300/90 ${c}`} />
            ))}
          </div>
        )}

        {error && (
          <div className="absolute inset-0 grid place-items-center p-6">
            <div className="glass max-w-sm rounded-3xl p-6 text-center">
              <AlertTriangle className="mx-auto h-10 w-10 text-amber-300" />
              <p className="mt-4 leading-relaxed text-white/90">{error}</p>
              <button onClick={() => nativeInput.current?.click()} className="btn-primary mt-6 w-full">
                <ImageUp className="h-5 w-5" /> Open device camera / gallery
              </button>
            </div>
          </div>
        )}

        <div className={`pointer-events-none absolute inset-0 bg-white transition-opacity duration-150 ${flash ? 'opacity-80' : 'opacity-0'}`} />

        {/* top bar */}
        <div className="absolute inset-x-0 top-0 flex items-start justify-between bg-gradient-to-b from-black/70 to-transparent p-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <div className="glass rounded-2xl px-4 py-2.5">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">{info.name}</p>
            <p className="text-sm text-white/85">{info.tip}</p>
          </div>
          <button onClick={onClose} className="glass grid h-11 w-11 shrink-0 place-items-center rounded-full" aria-label="Close camera">
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* controls */}
      <div className="flex items-center justify-around bg-black px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5">
        <button onClick={() => nativeInput.current?.click()} className="grid h-12 w-12 place-items-center rounded-full bg-white/10" aria-label="Pick from gallery">
          <ImageUp className="h-5 w-5" />
        </button>
        <button onClick={capture} disabled={!ready} aria-label="Capture photo"
          className="group grid h-20 w-20 place-items-center rounded-full border-4 border-white/80 disabled:opacity-40">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-emerald-300 to-emerald-600 transition group-active:scale-90">
            <Camera className="h-7 w-7" />
          </span>
        </button>
        <button onClick={() => setFacing((f) => (f === 'environment' ? 'user' : 'environment'))}
          className="grid h-12 w-12 place-items-center rounded-full bg-white/10" aria-label="Switch camera">
          <SwitchCamera className="h-5 w-5" />
        </button>
      </div>

      <input ref={nativeInput} type="file" accept="image/*" capture="environment" className="hidden"
        onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; if (f.length) { stop(); onCapture(f) } }} />
    </div>
  )
}
